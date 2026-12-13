package com.area.mobile.workflows

import com.area.mobile.api.models.EnabledRequest
import com.area.mobile.api.models.NodeInfo
import com.area.mobile.api.models.WorkflowResponse
import com.area.mobile.server.AreaApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// Workflows de l'utilisateur, null si erreur
suspend fun loadWorkflows(api: AreaApi): List<WorkflowResponse>? =
    withContext(Dispatchers.IO) {
        try {
            api.workflows.listWorkflows()
        } catch (_: Exception) {
            null
        }
    }

// Active ou coupe, null si refusé
suspend fun setEnabled(api: AreaApi, id: Int, enabled: Boolean): WorkflowResponse? =
    withContext(Dispatchers.IO) {
        try {
            api.workflows.setWorkflowEnabled(id, EnabledRequest(enabled))
        } catch (_: Exception) {
            null
        }
    }

// Résumé : déclencheur → réactions
fun summary(nodes: List<NodeInfo>): String {
    fun label(node: NodeInfo) = listOfNotNull(node.service, node.name).joinToString(" · ")
    val trigger = nodes.firstOrNull { it.kind == NodeInfo.Kind.trigger }?.let(::label) ?: "?"
    val reactions = nodes.filter { it.kind == NodeInfo.Kind.reaction }.joinToString(", ", transform = ::label)
    return if (reactions.isEmpty()) trigger else "$trigger → $reactions"
}
