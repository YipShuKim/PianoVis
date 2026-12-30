package com.ypw.pianovis

import android.app.Application
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.AppStrings

class PianoVisApplication : Application() {
    lateinit var appLanguage: AppLanguage
        private set

    lateinit var appStrings: AppStrings
        private set

    override fun onCreate() {
        super.onCreate()
        val systemTags = buildList {
            val locales = resources.configuration.locales
            for (i in 0 until locales.size()) {
                add(locales[i].toLanguageTag())
            }
        }
        appLanguage = AppLanguage.detect(systemTags)
        appStrings = AppStrings.load(this, appLanguage)
    }
}
