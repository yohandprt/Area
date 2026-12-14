package com.area.mobile.workflows

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.area.mobile.R
import com.area.mobile.api.models.NodeInfo
import com.area.mobile.api.models.RunResponse
import com.area.mobile.api.models.WorkflowResponse
import com.area.mobile.server.AreaApi
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import kotlinx.coroutines.launch

private val timeFormat = DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM)

// Historique des exécutions d'un workflow
@Composable
fun RunsScreen(api: AreaApi, workflow: WorkflowResponse, runOnOpen: Boolean, onBack: () -> Unit) {
    var runs by remember { mutableStateOf<List<RunResponse>?>(null) }
    var failed by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var running by remember { mutableStateOf(false) }
    var runFailed by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(attempt) {
        failed = false
        runs = loadRuns(api, workflow.id)
        failed = runs == null
    }

    // Lance puis recharge l'historique
    fun start() {
        running = true
        runFailed = false
        scope.launch {
            runFailed = runNow(api, workflow.id) == null
            running = false
            attempt++
        }
    }

    LaunchedEffect(Unit) { if (runOnOpen) start() }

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
                    workflow.name,
                    style = MaterialTheme.typography.headlineMedium,
                    modifier = Modifier.semantics { heading() },
                )
                Text(summary(workflow.nodes), style = MaterialTheme.typography.bodySmall)
                Button(enabled = !running, onClick = ::start, modifier = Modifier.padding(top = 8.dp)) {
                    Text(stringResource(if (running) R.string.runs_running_now else R.string.runs_run_now))
                }
                if (runFailed) {
                    Text(
                        stringResource(R.string.runs_run_failed),
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
                Text(
                    stringResource(R.string.runs_title),
                    style = MaterialTheme.typography.titleLarge,
                    modifier = Modifier.padding(top = 8.dp).semantics { heading() },
                )
            }
            val list = runs
            when {
                failed -> item {
                    Text(stringResource(R.string.load_failed))
                    Button(onClick = { attempt++ }) { Text(stringResource(R.string.retry)) }
                }
                list == null -> item { CircularProgressIndicator() }
                list.isEmpty() -> item { Text(stringResource(R.string.runs_empty)) }
                else -> items(list, key = { it.id }) { RunCard(it, workflow.nodes) }
            }
        }
    }
}

// Carte d'une exécution
@Composable
private fun RunCard(run: RunResponse, nodes: List<NodeInfo>) {
    val (label, color) = when (run.status) {
        RunResponse.Status.succeeded -> R.string.runs_succeeded to Color(0xFF1B6E2E)
        RunResponse.Status.failed -> R.string.runs_failed to MaterialTheme.colorScheme.error
        RunResponse.Status.running -> R.string.runs_in_progress to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(stringResource(label), color = color, style = MaterialTheme.typography.titleMedium)
            Text(
                run.startedAt.atZoneSameInstant(ZoneId.systemDefault()).format(timeFormat),
                style = MaterialTheme.typography.bodySmall,
            )
            run.error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            val failed = failedNode(run, nodes)
            nodes.forEachIndexed { position, node -> NodeLine(run, position, node, failed == position) }
        }
    }
}

// Statut et valeurs d'un nœud
@Composable
private fun NodeLine(run: RunResponse, position: Int, node: NodeInfo, failed: Boolean) {
    val values = nodeValues(run, position, node)
    val title = when (node.kind) {
        NodeInfo.Kind.trigger -> R.string.runs_node_trigger
        NodeInfo.Kind.condition -> R.string.runs_node_condition
        NodeInfo.Kind.reaction -> R.string.runs_node_reaction
    }
    val name = listOfNotNull(node.service, node.name).joinToString(" · ")
    Column {
        Text("${stringResource(title)} $name".trim(), style = MaterialTheme.typography.labelLarge)
        val detail = when {
            failed -> stringResource(R.string.runs_node_failed)
            values == null -> stringResource(R.string.runs_node_skipped)
            values.isEmpty() -> stringResource(R.string.runs_node_done)
            else -> values.entries.joinToString("\n") { (key, value) -> "$key = $value" }
        }
        Text(
            detail,
            color = if (failed) MaterialTheme.colorScheme.error else Color.Unspecified,
            style = MaterialTheme.typography.bodySmall,
        )
    }
}
