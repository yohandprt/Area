package com.area.mobile.server

import com.area.mobile.api.apis.AuthApi
import com.area.mobile.api.apis.DefaultApi
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient

enum class PingResult { OK, INVALID_URL, UNEXPECTED, UNREACHABLE }

// Crée les clients API d'un serveur
class AreaApi(val baseUrl: String, private val http: OkHttpClient = defaultHttp) {
    val default get() = DefaultApi(baseUrl, http)
    val auth get() = AuthApi(baseUrl, http)

    companion object {
        val defaultHttp: OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(5, TimeUnit.SECONDS)
            .readTimeout(10, TimeUnit.SECONDS)
            .build()
    }
}

// Vérifie que l'adresse répond à /ping
suspend fun checkServer(input: String, http: OkHttpClient = AreaApi.defaultHttp): PingResult {
    val url = normalizeServerUrl(input) ?: return PingResult.INVALID_URL
    return withContext(Dispatchers.IO) {
        try {
            val status = AreaApi(url, http).default.ping().status
            if (status == "ok") PingResult.OK else PingResult.UNEXPECTED
        } catch (_: java.io.IOException) {
            PingResult.UNREACHABLE
        } catch (_: Exception) {
            PingResult.UNEXPECTED
        }
    }
}
