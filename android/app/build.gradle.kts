plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.pookie.widget"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.pookie.widget"
        minSdk = 26
        targetSdk = 34
        // Each GitHub build gets a higher number, so a new APK installs over the old one.
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    // The key comes from the build machine (GitHub makes one for each build). It is never stored in the repo.
    val keystore = System.getenv("POOKIE_KEYSTORE")
    signingConfigs {
        create("pookie") {
            if (keystore != null) {
                storeFile = file(keystore)
                storePassword = System.getenv("POOKIE_KEY_PASSWORD")
                keyAlias = "pookie"
                keyPassword = System.getenv("POOKIE_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (keystore != null) "pookie" else "debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}
