package com.area.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.area.mobile.server.ServerScreen
import com.area.mobile.server.ServerSettings

class MainActivity : ComponentActivity() {
    // Lance l'application
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val settings = ServerSettings(applicationContext)
        setContent {
            MaterialTheme {
                AreaApp(settings)
            }
        }
    }
}

// Choisit l'écran à afficher
@Composable
fun AreaApp(settings: ServerSettings) {
    var serverUrl by remember { mutableStateOf(settings.url) }
    var editingServer by remember { mutableStateOf(serverUrl == null) }

    if (editingServer) {
        ServerScreen(initialUrl = serverUrl) { url ->
            settings.url = url
            serverUrl = url
            editingServer = false
        }
    } else {
        HomeScreen(serverUrl = serverUrl.orEmpty(), onChangeServer = { editingServer = true })
    }
}

// Écran d'accueil temporaire
@Composable
fun HomeScreen(serverUrl: String, onChangeServer: () -> Unit) {
    Scaffold { innerPadding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(stringResource(R.string.welcome), style = MaterialTheme.typography.headlineMedium)
            Text(stringResource(R.string.server_current, serverUrl))
            OutlinedButton(onClick = onChangeServer) {
                Text(stringResource(R.string.server_change))
            }
        }
    }
}
