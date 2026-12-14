package com.area.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.area.mobile.auth.EncryptedTokenStore
import com.area.mobile.auth.LoginScreen
import com.area.mobile.auth.TokenStore
import com.area.mobile.auth.currentEmail
import com.area.mobile.server.AreaApi
import com.area.mobile.server.ServerScreen
import com.area.mobile.server.ServerSettings
import com.area.mobile.services.ServicesScreen
import com.area.mobile.workflows.WorkflowsScreen

class MainActivity : ComponentActivity() {
    // Lance l'application
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val settings = ServerSettings(applicationContext)
        val tokens = EncryptedTokenStore(applicationContext)
        setContent {
            MaterialTheme(colorScheme = areaColors) {
                AreaApp(settings, tokens)
            }
        }
    }
}

// Couleur des boutons
private val areaColors = lightColorScheme(primary = Color(0xFF1F5BD8), onPrimary = Color.White)

enum class Page { HOME, SERVICES, WORKFLOWS }

// Choisit l'écran à afficher
@Composable
fun AreaApp(settings: ServerSettings, tokens: TokenStore) {
    var serverUrl by remember { mutableStateOf(settings.url) }
    var editingServer by remember { mutableStateOf(serverUrl == null) }
    var loggedIn by remember { mutableStateOf(tokens.read() != null) }
    val url = serverUrl

    when {
        editingServer || url == null -> ServerScreen(initialUrl = serverUrl) { newUrl ->
            if (newUrl != serverUrl) {
                tokens.clear()
                loggedIn = false
            }
            settings.url = newUrl
            serverUrl = newUrl
            editingServer = false
        }
        else -> {
            val api = remember(url) { AreaApi(url, tokens = tokens, onLoggedOut = { loggedIn = false }) }
            val changeServer = { editingServer = true }
            var page by remember(loggedIn) { mutableStateOf(Page.HOME) }
            BackHandler(enabled = loggedIn && page != Page.HOME) { page = Page.HOME }
            val back = { page = Page.HOME }
            if (loggedIn && page == Page.SERVICES) {
                ServicesScreen(api, onBack = back)
            } else if (loggedIn && page == Page.WORKFLOWS) {
                WorkflowsScreen(api, onBack = back)
            } else if (loggedIn) {
                HomeScreen(
                    api,
                    url,
                    onOpen = { page = it },
                    onLogout = { tokens.clear(); loggedIn = false },
                    onChangeServer = changeServer,
                )
            } else {
                LoginScreen(api, tokens, onLoggedIn = { loggedIn = true }, onChangeServer = changeServer)
            }
        }
    }
}

// Accueil de l'utilisateur connecté
@Composable
fun HomeScreen(
    api: AreaApi,
    serverUrl: String,
    onOpen: (Page) -> Unit,
    onLogout: () -> Unit,
    onChangeServer: () -> Unit,
) {
    var email by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(api) { email = currentEmail(api) }

    Scaffold { innerPadding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(innerPadding).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(stringResource(R.string.welcome), style = MaterialTheme.typography.headlineMedium)
            email?.let { Text(stringResource(R.string.home_logged_in_as, it)) }
            Text(stringResource(R.string.server_current, serverUrl))
            Button(onClick = { onOpen(Page.WORKFLOWS) }) {
                Text(stringResource(R.string.workflows_title))
            }
            OutlinedButton(onClick = { onOpen(Page.SERVICES) }) {
                Text(stringResource(R.string.services_title))
            }
            OutlinedButton(onClick = onLogout) {
                Text(stringResource(R.string.home_logout))
            }
            OutlinedButton(onClick = onChangeServer) {
                Text(stringResource(R.string.server_change))
            }
        }
    }
}
