package com.area.mobile.auth

import com.area.mobile.api.infrastructure.ClientException
import com.area.mobile.api.models.LoginRequest
import com.area.mobile.api.models.RegisterRequest
import com.area.mobile.server.AreaApi
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class AuthError {
    INVALID_CREDENTIALS,
    EMAIL_NOT_CONFIRMED,
    EMAIL_TAKEN,
    TOO_MANY_ATTEMPTS,
    INVALID_INPUT,
    UNREACHABLE,
    UNEXPECTED,
}

// Traduit une erreur d'appel en cause
fun authError(error: Exception): AuthError = when {
    error is IOException -> AuthError.UNREACHABLE
    error !is ClientException -> AuthError.UNEXPECTED
    error.statusCode == 401 -> AuthError.INVALID_CREDENTIALS
    error.statusCode == 403 -> AuthError.EMAIL_NOT_CONFIRMED
    error.statusCode == 409 -> AuthError.EMAIL_TAKEN
    error.statusCode == 429 -> AuthError.TOO_MANY_ATTEMPTS
    error.statusCode == 422 -> AuthError.INVALID_INPUT
    else -> AuthError.UNEXPECTED
}

// Connecte et garde les tokens
suspend fun login(api: AreaApi, tokens: TokenStore, email: String, password: String): AuthError? =
    withContext(Dispatchers.IO) {
        try {
            val response = api.auth.login(LoginRequest(email.trim(), password))
            tokens.save(Tokens(response.accessToken, response.refreshToken))
            null
        } catch (e: Exception) {
            authError(e)
        }
    }

// Crée le compte (email à confirmer)
suspend fun register(api: AreaApi, email: String, password: String): AuthError? =
    withContext(Dispatchers.IO) {
        try {
            api.auth.register(RegisterRequest(email.trim(), password))
            null
        } catch (e: Exception) {
            authError(e)
        }
    }

// Email de l'utilisateur connecté
suspend fun currentEmail(api: AreaApi): String? =
    withContext(Dispatchers.IO) {
        try {
            api.auth.me().email
        } catch (_: Exception) {
            null
        }
    }
