package com.area.mobile.server

import android.content.Context
import androidx.core.content.edit
import java.net.URI

// Nettoie et valide l'adresse saisie
fun normalizeServerUrl(input: String): String? {
    val url = input.trim().trimEnd('/')
    val uri = try {
        URI(url)
    } catch (_: Exception) {
        return null
    }
    val validScheme = uri.scheme == "http" || uri.scheme == "https"
    val onlyHost = uri.rawPath.isNullOrEmpty() && uri.rawQuery == null && uri.rawFragment == null
    if (!validScheme || uri.host.isNullOrEmpty() || uri.userInfo != null || !onlyHost) return null
    return url
}

// Garde l'adresse du serveur
class ServerSettings(context: Context) {
    private val prefs = context.getSharedPreferences("server", Context.MODE_PRIVATE)

    var url: String?
        get() = prefs.getString(KEY_URL, null)
        set(value) = prefs.edit { putString(KEY_URL, value) }

    private companion object {
        const val KEY_URL = "url"
    }
}
