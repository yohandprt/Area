package com.area.mobile.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.area.mobile.R
import com.area.mobile.server.AreaApi
import kotlinx.coroutines.launch

private const val MIN_PASSWORD = 8

// Connexion ou création de compte
@Composable
fun LoginScreen(api: AreaApi, tokens: TokenStore, onLoggedIn: () -> Unit, onChangeServer: () -> Unit) {
    var registering by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf<Int?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    // Envoie le formulaire au serveur
    fun submit() {
        if (email.isBlank() || password.isEmpty()) {
            message = R.string.auth_missing_fields
            return
        }
        if (registering && password.length < MIN_PASSWORD) {
            message = R.string.auth_password_too_short
            return
        }
        busy = true
        message = null
        scope.launch {
            if (registering) {
                val error = register(api, email, password)
                message = error?.message() ?: R.string.auth_registered
                if (error == null) registering = false
            } else {
                val error = login(api, tokens, email, password)
                if (error == null) onLoggedIn() else message = error.message()
            }
            busy = false
        }
    }

    Scaffold { innerPadding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(innerPadding).verticalScroll(rememberScrollState()).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(
                stringResource(if (registering) R.string.auth_register_title else R.string.auth_login_title),
                style = MaterialTheme.typography.headlineMedium,
            )
            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text(stringResource(R.string.auth_email)) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text(stringResource(R.string.auth_password)) },
                supportingText = if (registering) ({ Text(stringResource(R.string.auth_password_hint)) }) else null,
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                modifier = Modifier.fillMaxWidth(),
            )
            Button(enabled = !busy, onClick = ::submit) {
                Text(stringResource(if (registering) R.string.auth_register else R.string.auth_login))
            }
            message?.let {
                Text(stringResource(it), modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite })
            }
            TextButton(onClick = { registering = !registering; message = null }) {
                Text(stringResource(if (registering) R.string.auth_to_login else R.string.auth_to_register))
            }
            TextButton(onClick = onChangeServer) {
                Text(stringResource(R.string.server_change))
            }
        }
    }
}

// Texte affiché pour chaque erreur
private fun AuthError.message() = when (this) {
    AuthError.INVALID_CREDENTIALS -> R.string.auth_error_credentials
    AuthError.EMAIL_NOT_CONFIRMED -> R.string.auth_error_not_confirmed
    AuthError.EMAIL_TAKEN -> R.string.auth_error_email_taken
    AuthError.TOO_MANY_ATTEMPTS -> R.string.auth_error_too_many
    AuthError.INVALID_INPUT -> R.string.auth_error_invalid_input
    AuthError.UNREACHABLE -> R.string.ping_unreachable
    AuthError.UNEXPECTED -> R.string.ping_unexpected
}
