import JSZip from 'jszip';

export interface AndroidExportPayload {
  name: string;
  role: string;
  xHandle: string;
  widgetStyle: 'companion' | 'pill' | 'mini';
  defaultDestination: 'x-grok' | 'grok-web';
  quickPrompts: Array<{label: string; text: string}>;
  mascotPngBuffer: Buffer;
  icon192Buffer: Buffer;
  icon512Buffer: Buffer;
  maskable512Buffer: Buffer;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeKotlinString(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ')
    .replace(/\$/g, '\\$');
}

function sanitizeHandle(raw: string): string {
  return raw.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 15);
}

function sanitizeLabel(raw: string, fallback: string, maxLen: number): string {
  const cleaned = raw.trim().replace(/[\r\n]+/g, ' ').slice(0, maxLen);
  return cleaned || fallback;
}

export async function buildAndroidApkZip(payload: AndroidExportPayload): Promise<Buffer> {
  const appName = sanitizeLabel(payload.name, 'Atlas', 24);
  const subtitle = sanitizeLabel(payload.role, 'Your Grok', 32);
  const xHandle = sanitizeHandle(payload.xHandle);
  const defaultDestUrl =
    payload.defaultDestination === 'grok-web'
      ? 'https://grok.com'
      : 'https://x.com/i/grok';
  const xProfileUrl = xHandle ? `https://x.com/${xHandle}` : 'https://x.com/home';
  const prompts = payload.quickPrompts.slice(0, 3);
  while (prompts.length < 3) {
    const defaults = [
      {label: 'Plan my evening', text: 'Plan a calm evening for me. Keep it short.'},
      {label: 'Something good', text: 'Tell me one good, specific thing worth knowing today.'},
      {label: 'Help me decide', text: 'Help me decide something small. Ask one question first.'},
    ];
    prompts.push(defaults[prompts.length]);
  }

  const pkg = 'com.atlas.grokwidget';
  const pkgPath = 'app/src/main/java/com/atlas/grokwidget';
  const zip = new JSZip();

  // Root Gradle files
  zip.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${escapeKotlinString(appName)}GrokWidget"
include(":app")
`
  );

  zip.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`
  );

  zip.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
  );

  // App module Gradle
  zip.file(
    'app/build.gradle.kts',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.browser:browser:1.8.0")
}
`
  );

  zip.file(
    'app/proguard-rules.pro',
    `# Keep AppWidgetProvider receivers intact
-keep class ${pkg}.** { *; }
`
  );

  // AndroidManifest.xml with launcher + X/Grok deep links + 3 real AppWidgets
  zip.file(
    'app/src/main/AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />

    <queries>
        <package android:name="com.twitter.android" />
        <package android:name="ai.x.grok" />
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AtlasWidget">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Muse-style 4x2 Companion Card Widget -->
        <receiver
            android:name=".AtlasCompanionWidget"
            android:exported="true"
            android:label="@string/widget_companion_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/atlas_companion_info" />
        </receiver>

        <!-- Gemini-style 4x1 Compact Pill Bar Widget -->
        <receiver
            android:name=".AtlasPillWidget"
            android:exported="true"
            android:label="@string/widget_pill_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/atlas_pill_info" />
        </receiver>

        <!-- Cute 2x2 Mini Mascot Shortcut Widget -->
        <receiver
            android:name=".AtlasMiniWidget"
            android:exported="true"
            android:label="@string/widget_mini_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/atlas_mini_info" />
        </receiver>
    </application>
</manifest>
`
  );

  // Kotlin helper for deep-linking straight to X & Grok
  zip.file(
    `${pkgPath}/GrokLauncher.kt`,
    `package ${pkg}

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent

object GrokLauncher {
    const val DEFAULT_GROK_URL = "${escapeKotlinString(defaultDestUrl)}"
    const val X_PROFILE_URL = "${escapeKotlinString(xProfileUrl)}"

    fun openGrok(context: Context, prompt: String? = null) {
        val encoded = if (!prompt.isNullOrBlank()) Uri.encode(prompt.trim()) else null
        val targetUrl = when {
            DEFAULT_GROK_URL.contains("grok.com") && encoded != null -> "https://grok.com/?q=\$encoded"
            DEFAULT_GROK_URL.contains("grok.com") -> "https://grok.com"
            encoded != null -> "https://x.com/i/grok?text=\$encoded"
            else -> "https://x.com/i/grok"
        }

        // 1. Try native Grok app if user selected grok.com
        if (DEFAULT_GROK_URL.contains("grok.com")) {
            val grokIntent = context.packageManager.getLaunchIntentForPackage("ai.x.grok")
            if (grokIntent != null && encoded == null) {
                grokIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(grokIntent)
                return
            }
        }

        // 2. Try opening in installed X app or Chrome Custom Tab
        val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(webIntent)
        } catch (_: ActivityNotFoundException) {
            CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse(targetUrl))
        }
    }

    fun openX(context: Context) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(X_PROFILE_URL)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse("https://x.com"))
        }
    }
}
`
  );

  // MainActivity with quick ask + pin widget buttons
  zip.file(
    `${pkgPath}/MainActivity.kt`,
    `package ${pkg}

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Build
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import java.util.Calendar

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val greetingView = findViewById<TextView>(R.id.tv_greeting)
        val promptInput = findViewById<EditText>(R.id.et_prompt)
        val btnAsk = findViewById<Button>(R.id.btn_ask_grok)
        val btnOpenX = findViewById<Button>(R.id.btn_open_x)
        val btnPinCard = findViewById<Button>(R.id.btn_pin_companion)
        val btnPinPill = findViewById<Button>(R.id.btn_pin_pill)
        val btnPinMini = findViewById<Button>(R.id.btn_pin_mini)
        val mascot = findViewById<ImageView>(R.id.iv_mascot)

        greetingView.text = timeGreeting()

        intent?.getStringExtra("extra_prompt")?.let { preset ->
            if (preset.isNotBlank()) {
                GrokLauncher.openGrok(this, preset)
            }
        }

        mascot.setOnClickListener {
            GrokLauncher.openGrok(this)
        }

        btnAsk.setOnClickListener {
            val text = promptInput.text?.toString()?.trim()
            GrokLauncher.openGrok(this, if (text.isNullOrEmpty()) null else text)
        }

        btnOpenX.setOnClickListener {
            GrokLauncher.openX(this)
        }

        btnPinCard.setOnClickListener {
            pinWidget(AtlasCompanionWidget::class.java)
        }
        btnPinPill.setOnClickListener {
            pinWidget(AtlasPillWidget::class.java)
        }
        btnPinMini.setOnClickListener {
            pinWidget(AtlasMiniWidget::class.java)
        }
    }

    private fun timeGreeting(): String {
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        return when {
            hour < 5 -> "Still up. I\\u2019m right here."
            hour < 12 -> "Morning. One tap and I\\u2019m listening."
            hour < 17 -> "Right here when you need me."
            hour < 21 -> "Evening. What\\u2019s on your mind?"
            else -> "Quiet hours. I\\u2019m still awake."
        }
    }

    private fun pinWidget(providerClass: Class<*>) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(AppWidgetManager::class.java)
            val provider = ComponentName(this, providerClass)
            if (manager != null && manager.isRequestPinAppWidgetSupported) {
                manager.requestPinAppWidget(provider, null, null)
                return
            }
        }
        Toast.makeText(
            this,
            "Long-press your Home Screen, tap Widgets, and pick ${escapeKotlinString(appName)}.",
            Toast.LENGTH_LONG
        ).show()
    }
}
`
  );

  // Widget 1: Muse-style 4x2 Companion Card
  zip.file(
    `${pkgPath}/AtlasCompanionWidget.kt`,
    `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import java.util.Calendar

class AtlasCompanionWidget : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_atlas_companion)
            val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
            val greeting = when {
                hour < 5 -> "Still up. I\\u2019m right here."
                hour < 12 -> "Morning. One tap and I\\u2019m listening."
                hour < 17 -> "Right here when you need me."
                hour < 21 -> "Evening. What\\u2019s on your mind?"
                else -> "Quiet hours. I\\u2019m still awake."
            }
            views.setTextViewText(R.id.widget_greeting, greeting)

            val grokIntent = Intent(Intent.ACTION_VIEW, Uri.parse(GrokLauncher.DEFAULT_GROK_URL))
            val grokPending = PendingIntent.getActivity(
                context,
                100 + appWidgetId,
                grokIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, grokPending)
            views.setOnClickPendingIntent(R.id.widget_btn_talk, grokPending)

            val xIntent = Intent(Intent.ACTION_VIEW, Uri.parse(GrokLauncher.X_PROFILE_URL))
            val xPending = PendingIntent.getActivity(
                context,
                200 + appWidgetId,
                xIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_btn_x, xPending)

            val chip1Intent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse(promptUrl("${escapeKotlinString(prompts[0].text)}"))
            )
            views.setOnClickPendingIntent(
                R.id.widget_chip_1,
                PendingIntent.getActivity(
                    context,
                    300 + appWidgetId,
                    chip1Intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )

            val chip2Intent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse(promptUrl("${escapeKotlinString(prompts[1].text)}"))
            )
            views.setOnClickPendingIntent(
                R.id.widget_chip_2,
                PendingIntent.getActivity(
                    context,
                    400 + appWidgetId,
                    chip2Intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }

    private fun promptUrl(prompt: String): String {
        val encoded = Uri.encode(prompt)
        return if (GrokLauncher.DEFAULT_GROK_URL.contains("grok.com")) {
            "https://grok.com/?q=\$encoded"
        } else {
            "https://x.com/i/grok?text=\$encoded"
        }
    }
}
`
  );

  // Widget 2: Gemini-style 4x1 Pill Bar
  zip.file(
    `${pkgPath}/AtlasPillWidget.kt`,
    `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class AtlasPillWidget : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_atlas_pill)

            val grokIntent = Intent(Intent.ACTION_VIEW, Uri.parse(GrokLauncher.DEFAULT_GROK_URL))
            val grokPending = PendingIntent.getActivity(
                context,
                500 + appWidgetId,
                grokIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.pill_root, grokPending)

            val xIntent = Intent(Intent.ACTION_VIEW, Uri.parse(GrokLauncher.X_PROFILE_URL))
            val xPending = PendingIntent.getActivity(
                context,
                600 + appWidgetId,
                xIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.pill_btn_x, xPending)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
`
  );

  // Widget 3: Cute 2x2 Mini Mascot
  zip.file(
    `${pkgPath}/AtlasMiniWidget.kt`,
    `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class AtlasMiniWidget : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_atlas_mini)
            val grokIntent = Intent(Intent.ACTION_VIEW, Uri.parse(GrokLauncher.DEFAULT_GROK_URL))
            val pending = PendingIntent.getActivity(
                context,
                700 + appWidgetId,
                grokIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.mini_root, pending)
            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
`
  );

  // Resources
  zip.file(
    'app/src/main/res/values/strings.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(appName)}</string>
    <string name="app_subtitle">${escapeXml(subtitle)}</string>
    <string name="widget_companion_label">${escapeXml(appName)} Card (4×2)</string>
    <string name="widget_pill_label">${escapeXml(appName)} Pill (4×1)</string>
    <string name="widget_mini_label">${escapeXml(appName)} Mini (2×2)</string>
    <string name="chip_1_label">${escapeXml(prompts[0].label)}</string>
    <string name="chip_2_label">${escapeXml(prompts[1].label)}</string>
    <string name="talk_cta">Talk to ${escapeXml(appName)}</string>
    <string name="ask_hint">Ask ${escapeXml(appName)} on Grok…</string>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/colors.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="atlas_wallpaper">#0E0F11</color>
    <color name="atlas_ink">#121314</color>
    <color name="atlas_surface">#1C1E22</color>
    <color name="atlas_surface_2">#26282D</color>
    <color name="atlas_paper">#F3F1EC</color>
    <color name="atlas_muted">#A7A39B</color>
    <color name="atlas_line">#34363C</color>
    <color name="atlas_red">#FF2E43</color>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/styles.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.AtlasWidget" parent="Theme.Material3.Dark.NoActionBar">
        <item name="android:windowBackground">@color/atlas_wallpaper</item>
        <item name="android:statusBarColor">@color/atlas_wallpaper</item>
        <item name="android:navigationBarColor">@color/atlas_wallpaper</item>
        <item name="colorPrimary">@color/atlas_paper</item>
        <item name="colorOnPrimary">@color/atlas_ink</item>
    </style>
</resources>
`
  );

  // Drawables
  zip.file(
    'app/src/main/res/drawable/bg_widget_card.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1C1E22" />
    <corners android:radius="28dp" />
    <stroke android:width="1dp" android:color="#2E3036" />
</shape>
`
  );

  zip.file(
    'app/src/main/res/drawable/bg_widget_pill.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1C1E22" />
    <corners android:radius="32dp" />
    <stroke android:width="1dp" android:color="#34363C" />
</shape>
`
  );

  zip.file(
    'app/src/main/res/drawable/bg_btn_paper.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F3F1EC" />
    <corners android:radius="16dp" />
</shape>
`
  );

  zip.file(
    'app/src/main/res/drawable/bg_chip_outline.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#26282D" />
    <corners android:radius="20dp" />
    <stroke android:width="1dp" android:color="#3A3D44" />
</shape>
`
  );

  // Layouts
  zip.file(
    'app/src/main/res/layout/activity_main.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/atlas_wallpaper"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="20dp"
        android:gravity="center_horizontal">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="vertical"
            android:background="@drawable/bg_widget_card"
            android:padding="20dp"
            android:layout_marginTop="24dp">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="@string/app_name"
                android:textColor="@color/atlas_paper"
                android:textSize="13sp"
                android:textStyle="bold"
                android:letterSpacing="0.14"
                android:textAllCaps="true" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="@string/app_subtitle"
                android:textColor="@color/atlas_muted"
                android:textSize="13sp"
                android:layout_marginTop="2dp" />

            <ImageView
                android:id="@+id/iv_mascot"
                android:layout_width="168dp"
                android:layout_height="168dp"
                android:layout_gravity="center_horizontal"
                android:layout_marginTop="16dp"
                android:layout_marginBottom="12dp"
                android:src="@drawable/atlas_mascot"
                android:contentDescription="@string/app_name" />

            <TextView
                android:id="@+id/tv_greeting"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:textColor="@color/atlas_paper"
                android:textSize="24sp"
                android:fontFamily="serif"
                android:layout_marginBottom="16dp" />

            <EditText
                android:id="@+id/et_prompt"
                android:layout_width="match_parent"
                android:layout_height="52dp"
                android:background="@drawable/bg_chip_outline"
                android:hint="@string/ask_hint"
                android:textColor="@color/atlas_paper"
                android:textColorHint="@color/atlas_muted"
                android:paddingStart="16dp"
                android:paddingEnd="16dp"
                android:inputType="text"
                android:imeOptions="actionSend"
                android:layout_marginBottom="12dp" />

            <Button
                android:id="@+id/btn_ask_grok"
                android:layout_width="match_parent"
                android:layout_height="52dp"
                android:text="@string/talk_cta"
                android:textAllCaps="false"
                android:textColor="@color/atlas_ink"
                android:textStyle="bold"
                android:background="@drawable/bg_btn_paper" />

            <Button
                android:id="@+id/btn_open_x"
                android:layout_width="match_parent"
                android:layout_height="48dp"
                android:layout_marginTop="10dp"
                android:text="Open X Profile"
                android:textAllCaps="false"
                android:textColor="@color/atlas_paper"
                android:background="@drawable/bg_chip_outline" />
        </LinearLayout>

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="Pin Home-Screen Widget"
            android:textColor="@color/atlas_muted"
            android:textSize="13sp"
            android:layout_marginTop="24dp"
            android:layout_marginBottom="10dp" />

        <Button
            android:id="@+id/btn_pin_companion"
            android:layout_width="match_parent"
            android:layout_height="48dp"
            android:text="Add 4×2 Companion Card"
            android:textAllCaps="false"
            android:textColor="@color/atlas_paper"
            android:background="@drawable/bg_chip_outline" />

        <Button
            android:id="@+id/btn_pin_pill"
            android:layout_width="match_parent"
            android:layout_height="48dp"
            android:layout_marginTop="8dp"
            android:text="Add 4×1 Compact Pill Bar"
            android:textAllCaps="false"
            android:textColor="@color/atlas_paper"
            android:background="@drawable/bg_chip_outline" />

        <Button
            android:id="@+id/btn_pin_mini"
            android:layout_width="match_parent"
            android:layout_height="48dp"
            android:layout_marginTop="8dp"
            android:text="Add 2×2 Mini Mascot"
            android:textAllCaps="false"
            android:textColor="@color/atlas_paper"
            android:background="@drawable/bg_chip_outline" />
    </LinearLayout>
</ScrollView>
`
  );

  zip.file(
    'app/src/main/res/layout/widget_atlas_companion.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/bg_widget_card"
    android:orientation="vertical"
    android:padding="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:orientation="horizontal"
        android:gravity="center_vertical">

        <ImageView
            android:layout_width="68dp"
            android:layout_height="68dp"
            android:src="@drawable/atlas_mascot"
            android:contentDescription="@string/app_name" />

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:layout_marginStart="12dp">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="@string/app_name"
                android:textColor="@color/atlas_muted"
                android:textSize="11sp"
                android:textStyle="bold"
                android:letterSpacing="0.12"
                android:textAllCaps="true" />

            <TextView
                android:id="@+id/widget_greeting"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="One tap and I’m listening."
                android:textColor="@color/atlas_paper"
                android:textSize="16sp"
                android:fontFamily="serif"
                android:maxLines="2"
                android:layout_marginTop="2dp" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:layout_marginTop="8dp">

        <TextView
            android:id="@+id/widget_btn_talk"
            android:layout_width="0dp"
            android:layout_height="40dp"
            android:layout_weight="1"
            android:gravity="center"
            android:text="@string/talk_cta"
            android:textColor="@color/atlas_ink"
            android:textSize="13sp"
            android:textStyle="bold"
            android:background="@drawable/bg_btn_paper" />

        <TextView
            android:id="@+id/widget_btn_x"
            android:layout_width="48dp"
            android:layout_height="40dp"
            android:layout_marginStart="8dp"
            android:gravity="center"
            android:text="X"
            android:textColor="@color/atlas_paper"
            android:textSize="14sp"
            android:textStyle="bold"
            android:background="@drawable/bg_chip_outline" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:layout_marginTop="6dp">

        <TextView
            android:id="@+id/widget_chip_1"
            android:layout_width="0dp"
            android:layout_height="32dp"
            android:layout_weight="1"
            android:gravity="center"
            android:maxLines="1"
            android:ellipsize="end"
            android:text="@string/chip_1_label"
            android:textColor="@color/atlas_paper"
            android:textSize="11sp"
            android:background="@drawable/bg_chip_outline"
            android:paddingStart="8dp"
            android:paddingEnd="8dp" />

        <TextView
            android:id="@+id/widget_chip_2"
            android:layout_width="0dp"
            android:layout_height="32dp"
            android:layout_weight="1"
            android:layout_marginStart="6dp"
            android:gravity="center"
            android:maxLines="1"
            android:ellipsize="end"
            android:text="@string/chip_2_label"
            android:textColor="@color/atlas_paper"
            android:textSize="11sp"
            android:background="@drawable/bg_chip_outline"
            android:paddingStart="8dp"
            android:paddingEnd="8dp" />
    </LinearLayout>
</LinearLayout>
`
  );

  zip.file(
    'app/src/main/res/layout/widget_atlas_pill.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/pill_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/bg_widget_pill"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:paddingStart="10dp"
    android:paddingEnd="10dp">

    <ImageView
        android:layout_width="40dp"
        android:layout_height="40dp"
        android:src="@drawable/atlas_mascot"
        android:contentDescription="@string/app_name" />

    <TextView
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:layout_marginStart="10dp"
        android:text="@string/ask_hint"
        android:textColor="@color/atlas_muted"
        android:textSize="14sp"
        android:maxLines="1"
        android:ellipsize="end" />

    <TextView
        android:id="@+id/pill_btn_x"
        android:layout_width="36dp"
        android:layout_height="36dp"
        android:gravity="center"
        android:text="X"
        android:textColor="@color/atlas_paper"
        android:textSize="13sp"
        android:textStyle="bold"
        android:background="@drawable/bg_chip_outline" />
</LinearLayout>
`
  );

  zip.file(
    'app/src/main/res/layout/widget_atlas_mini.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/mini_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/bg_widget_card"
    android:orientation="vertical"
    android:gravity="center"
    android:padding="12dp">

    <ImageView
        android:layout_width="64dp"
        android:layout_height="64dp"
        android:src="@drawable/atlas_mascot"
        android:contentDescription="@string/app_name" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:text="@string/app_name"
        android:textColor="@color/atlas_paper"
        android:textSize="12sp"
        android:textStyle="bold" />
</LinearLayout>
`
  );

  // AppWidget provider metadata XMLs
  zip.file(
    'app/src/main/res/xml/atlas_companion_info.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="130dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_atlas_companion"
    android:previewImage="@drawable/atlas_mascot" />
`
  );

  zip.file(
    'app/src/main/res/xml/atlas_pill_info.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="48dp"
    android:targetCellWidth="4"
    android:targetCellHeight="1"
    android:resizeMode="horizontal"
    android:widgetCategory="home_screen"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_atlas_pill"
    android:previewImage="@drawable/atlas_mascot" />
`
  );

  zip.file(
    'app/src/main/res/xml/atlas_mini_info.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="110dp"
    android:minHeight="110dp"
    android:targetCellWidth="2"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_atlas_mini"
    android:previewImage="@drawable/atlas_mascot" />
`
  );

  // Add real PNG mascot and launcher icon assets
  zip.file('app/src/main/res/drawable/atlas_mascot.png', payload.mascotPngBuffer);
  zip.file('app/src/main/res/mipmap-hdpi/ic_launcher.png', payload.icon192Buffer);
  zip.file('app/src/main/res/mipmap-hdpi/ic_launcher_round.png', payload.maskable512Buffer);
  zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher.png', payload.icon192Buffer);
  zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher_round.png', payload.maskable512Buffer);
  zip.file('app/src/main/res/mipmap-xxhdpi/ic_launcher.png', payload.icon512Buffer);
  zip.file('app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', payload.maskable512Buffer);
  zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', payload.icon512Buffer);
  zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', payload.maskable512Buffer);

  // GitHub Actions auto-build workflow so user can get an APK without installing Android Studio
  zip.file(
    '.github/workflows/build-apk.yml',
    `name: Build Atlas Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.10.2

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'atlas'}-grok-widget-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`
  );

  // Friendly README
  zip.file(
    'README.md',
    `# ${appName} — Android Grok Widget APK

Your custom Android app and home-screen widgets linking directly to X and Grok.

## Included Home-Screen Widgets
1. **${appName} Card (4×2)** — Muse-style companion card with mascot, greeting, quick prompts, Talk to ${appName} button, and X shortcut.
2. **${appName} Pill (4×1)** — Compact Gemini-style search bar with mascot on the left and quick X button on the right.
3. **${appName} Mini (2×2)** — Cute square mascot shortcut badge.

## Option 1: Build APK automatically on GitHub (No Android Studio needed)
1. Upload this unzipped folder to a new GitHub repository.
2. Open the **Actions** tab and click **Build Atlas Android APK** → **Run workflow**.
3. Download the finished \`app-debug.apk\` artifact and install it on your Android phone.

## Option 2: Build APK in Android Studio
1. Open this folder in Android Studio.
2. Let Gradle sync, then choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
3. Copy \`app/build/outputs/apk/debug/app-debug.apk\` to your phone and tap to install.

## Pinning the Widget
Open ${appName} on your phone and tap one of the **Add Widget** buttons, or long-press your Android home screen → **Widgets** → **${appName}**.

- Default Grok destination: \`${defaultDestUrl}\`
- Linked X profile: \`${xProfileUrl}\`
`
  );

  return zip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE'});
}
