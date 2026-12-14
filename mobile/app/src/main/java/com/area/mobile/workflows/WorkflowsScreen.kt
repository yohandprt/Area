package com.area.mobile.workflows

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.area.mobile.R
import com.area.mobile.api.models.WorkflowResponse
import com.area.mobile.server.AreaApi
import kotlinx.coroutines.launch

// Liste des workflows avec interrupteur
@Composable
fun WorkflowsScreen(api: AreaApi, onBack: () -> Unit) {
    var workflows by remember { mutableStateOf<List<WorkflowResponse>?>(null) }
    var failed by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var pending by remember { mutableStateOf<Int?>(null) }
    var toggleFailed by remember { mutableStateOf(false) }
    var opened by remember { mutableStateOf<Pair<WorkflowResponse, Boolean>?>(null) }
    val scope = rememberCoroutineScope()

    val shown = opened
    if (shown != null) {
        BackHandler { opened = null }
        RunsScreen(api, shown.first, runOnOpen = shown.second, onBack = { opened = null })
        return
    }

    LaunchedEffect(attempt) {
        failed = false
        toggleFailed = false
        workflows = loadWorkflows(api)
        failed = workflows == null
    }

    // Envoie le nouvel état au serveur
    fun toggle(workflow: WorkflowResponse, enabled: Boolean) {
        pending = workflow.id
        toggleFailed = false
        scope.launch {
            val updated = setEnabled(api, workflow.id, enabled)
            if (updated == null) {
                toggleFailed = true
            } else {
                workflows = workflows?.map { if (it.id == updated.id) updated else it }
            }
            pending = null
        }
    }

    Scaffold { innerPadding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(innerPadding),
            contentPadding = PaddingValues(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = onBack) { Text(stringResource(R.string.back)) }
                    TextButton(onClick = { attempt++ }) { Text(stringResource(R.string.refresh)) }
                }
                Text(
                    stringResource(R.string.workflows_title),
                    style = MaterialTheme.typography.headlineMedium,
                    modifier = Modifier.semantics { heading() },
                )
                if (toggleFailed) {
                    Text(
                        stringResource(R.string.workflows_toggle_failed),
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
            }
            val list = workflows
            when {
                failed -> item {
                    Text(stringResource(R.string.load_failed))
                    Button(onClick = { attempt++ }) { Text(stringResource(R.string.retry)) }
                }
                list == null -> item { CircularProgressIndicator() }
                list.isEmpty() -> item { Text(stringResource(R.string.workflows_empty)) }
                else -> items(list, key = { it.id }) { workflow ->
                    WorkflowCard(
                        workflow,
                        busy = pending == workflow.id,
                        onToggle = { toggle(workflow, it) },
                        onRun = { opened = workflow to true },
                        onHistory = { opened = workflow to false },
                    )
                }
            }
        }
    }
}

// Carte d'un workflow
@Composable
private fun WorkflowCard(workflow: WorkflowResponse, busy: Boolean, onToggle: (Boolean) -> Unit, onRun: () -> Unit, onHistory: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .toggleable(workflow.enabled, enabled = !busy, role = Role.Switch, onValueChange = onToggle)
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(workflow.name, style = MaterialTheme.typography.titleMedium)
                Text(summary(workflow.nodes), style = MaterialTheme.typography.bodySmall)
                Text(
                    stringResource(if (workflow.enabled) R.string.workflows_on else R.string.workflows_off),
                    style = MaterialTheme.typography.labelMedium,
                )
            }
            Switch(checked = workflow.enabled, onCheckedChange = null, enabled = !busy)
        }
        Row(
            modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Button(onClick = onRun) { Text(stringResource(R.string.runs_run_now)) }
            OutlinedButton(onClick = onHistory) { Text(stringResource(R.string.runs_history)) }
        }
    }
}
