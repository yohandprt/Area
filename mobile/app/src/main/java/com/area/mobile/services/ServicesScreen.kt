package com.area.mobile.services

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.area.mobile.R
import com.area.mobile.api.models.ServiceInfo
import com.area.mobile.server.AreaApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// Services du serveur, null si erreur
suspend fun loadServices(api: AreaApi): List<ServiceInfo>? =
    withContext(Dispatchers.IO) {
        try {
            api.default.about().server.services
        } catch (_: Exception) {
            null
        }
    }

// Liste des services, actions et réactions
@Composable
fun ServicesScreen(api: AreaApi, onBack: () -> Unit) {
    var services by remember { mutableStateOf<List<ServiceInfo>?>(null) }
    var failed by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    LaunchedEffect(attempt) {
        failed = false
        services = loadServices(api)
        failed = services == null
    }

    Scaffold { innerPadding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(innerPadding),
            contentPadding = PaddingValues(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                TextButton(onClick = onBack) { Text(stringResource(R.string.back)) }
                Text(
                    stringResource(R.string.services_title),
                    style = MaterialTheme.typography.headlineMedium,
                    modifier = Modifier.semantics { heading() },
                )
            }
            val list = services
            when {
                failed -> item {
                    Text(stringResource(R.string.load_failed))
                    Button(onClick = { attempt++ }) { Text(stringResource(R.string.retry)) }
                }
                list == null -> item { CircularProgressIndicator() }
                else -> items(list, key = { it.name }) { ServiceCard(it) }
            }
        }
    }
}

// Carte d'un service
@Composable
private fun ServiceCard(service: ServiceInfo) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                service.name.replaceFirstChar { it.uppercase() },
                style = MaterialTheme.typography.titleLarge,
                modifier = Modifier.semantics { heading() },
            )
            if (!service.description.equals(service.name, ignoreCase = true)) Text(service.description)
            if (service.oauth != null) {
                Text(stringResource(R.string.services_needs_account), style = MaterialTheme.typography.bodySmall)
            }
            Capabilities(R.string.services_actions, service.actions.map { it.name to it.description })
            Capabilities(R.string.services_reactions, service.reactions.map { it.name to it.description })
        }
    }
}

// Liste des actions ou réactions
@Composable
private fun Capabilities(title: Int, entries: List<Pair<String, String>>) {
    if (entries.isEmpty()) return
    Text(stringResource(title), style = MaterialTheme.typography.titleSmall)
    entries.forEach { (name, description) ->
        Text("• $name : $description", style = MaterialTheme.typography.bodyMedium)
    }
}
