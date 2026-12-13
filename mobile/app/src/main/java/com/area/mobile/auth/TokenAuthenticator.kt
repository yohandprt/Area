package com.area.mobile.auth

import com.area.mobile.api.apis.AuthApi
import com.area.mobile.api.infrastructure.ClientException
import com.area.mobile.api.models.RefreshRequest
import okhttp3.Authenticator
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.Route

private const val AUTHORIZATION = "Authorization"

private fun Request.withToken(access: String) = newBuilder().header(AUTHORIZATION, "Bearer $access").build()

// Ajoute le token d'accès aux requêtes
class BearerInterceptor(private val tokens: TokenStore) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val access = tokens.read()?.access
        val request = chain.request()
        return chain.proceed(if (access == null) request else request.withToken(access))
    }
}

// Renouvelle le token après un 401
class TokenAuthenticator(
    private val baseUrl: String,
    private val http: OkHttpClient,
    private val tokens: TokenStore,
    private val onLoggedOut: () -> Unit,
) : Authenticator {
    override fun authenticate(route: Route?, response: Response): Request? {
        val sent = response.request.header(AUTHORIZATION)?.removePrefix("Bearer ") ?: return null
        if (response.priorResponse != null) return logOut()
        synchronized(this) {
            val current = tokens.read() ?: return logOut()
            if (current.access != sent) return response.request.withToken(current.access)
            val renewed = try {
                AuthApi(baseUrl, http).refresh(RefreshRequest(current.refresh))
            } catch (_: ClientException) {
                return logOut()
            } catch (_: Exception) {
                return null
            }
            tokens.save(Tokens(renewed.accessToken, renewed.refreshToken))
            return response.request.withToken(renewed.accessToken)
        }
    }

    // Oublie la session expirée
    private fun logOut(): Request? {
        tokens.clear()
        onLoggedOut()
        return null
    }
}
