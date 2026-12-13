package com.area.mobile.server

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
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
import androidx.compose.ui.unit.dp
import com.area.mobile.R
import kotlinx.coroutines.launch

// Saisie et test de l'adresse
@Composable
fun ServerScreen(initialUrl: String?, onSaved: (String) -> Unit) {
    var input by remember { mutableStateOf(initialUrl ?: "") }
    var result by remember { mutableStateOf<PingResult?>(null) }
    var checking by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Scaffold { innerPadding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(stringResource(R.string.server_title), style = MaterialTheme.typography.headlineMedium)
            Text(stringResource(R.string.server_help))
            OutlinedTextField(
                value = input,
                onValueChange = { input = it },
                label = { Text(stringResource(R.string.server_url_label)) },
                placeholder = { Text("http://192.168.1.10:8080") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                modifier = Modifier.fillMaxWidth(),
            )
            Button(
                enabled = !checking,
                onClick = {
                    checking = true
                    result = null
                    scope.launch {
                        val ping = checkServer(input)
                        result = ping
                        checking = false
                        if (ping == PingResult.OK) onSaved(normalizeServerUrl(input)!!)
                    }
                },
            ) {
                Text(stringResource(if (checking) R.string.server_checking else R.string.server_save))
            }
            result?.let {
                Text(
                    text = stringResource(it.message()),
                    modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                )
            }
        }
    }
}

// Texte affiché pour chaque résultat
private fun PingResult.message() = when (this) {
    PingResult.OK -> R.string.ping_ok
    PingResult.INVALID_URL -> R.string.ping_invalid_url
    PingResult.UNEXPECTED -> R.string.ping_unexpected
    PingResult.UNREACHABLE -> R.string.ping_unreachable
}
