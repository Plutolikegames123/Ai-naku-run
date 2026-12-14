import JSZip from 'jszip';
import { ApkConfig, Project } from '../types/studio';
import { buildSandboxHtml } from './sandboxBuilder';

export function buildDefaultApkConfig(project: Project): ApkConfig {
  const slug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 20) || 'neonapp';
  return {
    appName: project.title,
    packageId: `com.plutolikegames.${slug}`,
    versionName: '1.0.0',
    versionCode: 1,
    orientation: project.framework === 'canvas2d' ? 'landscape' : 'portrait',
    themeColor: '#131314',
    wrapperMode: 'capacitor',
  };
}

export function generateBuildApkWorkflowYml(config: ApkConfig): string {
  const safeName = config.appName.replace(/[^a-zA-Z0-9._-]/g, '-');
  return `name: Build Android APK (${config.appName})

on:
  push:
    branches: ['main', 'master']
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Setup Java 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Install Capacitor & build web bundle
        run: |
          npm install @capacitor/core @capacitor/cli @capacitor/android --legacy-peer-deps || true
          if [ ! -d "android" ]; then
            npx cap add android
          fi
          npx cap sync android

      - name: Build Debug APK with Gradle
        working-directory: android
        run: |
          chmod +x gradlew || true
          ./gradlew assembleDebug

      - name: Upload free APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${safeName}-debug-apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
`;
}

export function generateAndroidProjectFiles(
  project: Project,
  config: ApkConfig
): Record<string, string> {
  const bundledHtml = buildSandboxHtml(project.files);
  const pkgPath = config.packageId.replace(/\./g, '/');
  const screenOrientation = config.orientation === 'landscape' ? 'sensorLandscape' : 'portrait';
  const slug =
    config.appName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'neon-android-app';

  const files: Record<string, string> = {
    'www/index.html': bundledHtml,
    'www/manifest.webmanifest': JSON.stringify(
      {
        name: config.appName,
        short_name: config.appName.slice(0, 12),
        start_url: './index.html',
        display: 'standalone',
        orientation: config.orientation,
        theme_color: config.themeColor,
        background_color: '#131314',
      },
      null,
      2
    ),
    'capacitor.config.json': JSON.stringify(
      {
        appId: config.packageId,
        appName: config.appName,
        webDir: 'www',
        bundledWebRuntime: false,
        android: {
          backgroundColor: config.themeColor,
          allowMixedContent: true,
        },
      },
      null,
      2
    ),
    'package.json': JSON.stringify(
      {
        name: slug,
        version: config.versionName,
        private: true,
        scripts: {
          'cap:sync': 'npx cap sync android',
          'apk:debug': 'cd android && ./gradlew assembleDebug',
        },
        dependencies: {
          '@capacitor/android': '^6.1.2',
          '@capacitor/core': '^6.1.2',
        },
        devDependencies: {
          '@capacitor/cli': '^6.1.2',
        },
      },
      null,
      2
    ),
    'android/app/build.gradle': `apply plugin: 'com.android.application'

android {
    namespace "${config.packageId}"
    compileSdk 34
    defaultConfig {
        applicationId "${config.packageId}"
        minSdk 24
        targetSdk 34
        versionCode ${config.versionCode}
        versionName "${config.versionName}"
    }
    buildTypes {
        release {
            minifyEnabled false
        }
    }
}

dependencies {
    implementation fileTree(dir: 'libs', include: ['*.jar'])
    implementation 'androidx.appcompat:appcompat:1.7.0'
    implementation project(':capacitor-android')
}`,
    'android/app/src/main/AndroidManifest.xml': `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:hardwareAccelerated="true">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="${screenOrientation}"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`,
    'android/app/src/main/res/values/strings.xml': `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${config.appName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>
    <string name="title_activity_main">${config.appName.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>
    <string name="package_name">${config.packageId}</string>
</resources>`,
    [`android/app/src/main/java/${pkgPath}/MainActivity.java`]: `package ${config.packageId};

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }
}`,
    '.github/workflows/build-apk.yml': generateBuildApkWorkflowYml(config),
  };

  if (config.wrapperMode === 'cordova') {
    files['config.xml'] = `<?xml version='1.0' encoding='utf-8'?>
<widget id="${config.packageId}" version="${config.versionName}" xmlns="http://www.w3.org/ns/widgets">
    <name>${config.appName}</name>
    <content src="index.html" />
    <preference name="Orientation" value="${config.orientation}" />
    <preference name="BackgroundColor" value="${config.themeColor}" />
    <allow-intent href="http://*/*" />
    <allow-intent href="https://*/*" />
</widget>`;
  }

  return files;
}

export async function downloadAndroidProjectZip(
  project: Project,
  config: ApkConfig
): Promise<string[]> {
  const androidFiles = generateAndroidProjectFiles(project, config);
  const zip = new JSZip();

  for (const [path, content] of Object.entries(androidFiles)) {
    zip.file(path, content);
  }

  // Also include original source files inside src-backup/
  for (const [path, content] of Object.entries(project.files)) {
    zip.file(`source/${path}`, content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug =
    config.appName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'neon-studio-app';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-android-apk-project.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return Object.keys(androidFiles);
}
