package com.area.mobile.workflows

import com.area.mobile.api.models.NodeInfo
import com.area.mobile.api.models.RunResponse
import com.area.mobile.server.AreaApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonPrimitive

// Lance le workflow, null si refusé
suspend fun runNow(api: AreaApi, id: Int): RunResponse? =
    withContext(Dispatchers.IO) {
        try {
            api.runs.runWorkflowNow(id)
        } catch (_: Exception) {
            null
        }
    }

// Exécutions, la plus récente d'abord
suspend fun loadRuns(api: AreaApi, id: Int): List<RunResponse>? =
    withContext(Dispatchers.IO) {
        try {
            api.runs.listRuns(id)
        } catch (_: Exception) {
            null
        }
    }

// Valeurs d'un nœud, null si sauté
fun nodeValues(run: RunResponse, position: Int, node: NodeInfo): Map<String, String>? {
    val key = if (node.kind == NodeInfo.Kind.trigger) "trigger" else "node_$position"
    return run.nodeValues[key]?.mapValues { (_, value) -> (value as? JsonPrimitive)?.content ?: value.toString() }
}

// Position du nœud qui a échoué
fun failedNode(run: RunResponse, nodes: List<NodeInfo>): Int? {
    if (run.status != RunResponse.Status.failed) return null
    var branch: String? = null
    nodes.forEachIndexed { position, node ->
        val values = nodeValues(run, position, node)
        if (values == null && (node.branch == null || node.branch.value == branch)) return position
        values?.get("result")?.let { branch = it }
    }
    return null
}
