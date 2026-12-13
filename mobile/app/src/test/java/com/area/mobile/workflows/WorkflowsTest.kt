package com.area.mobile.workflows

import com.area.mobile.api.models.NodeInfo
import com.area.mobile.auth.MemoryTokenStore
import com.area.mobile.auth.Tokens
import com.area.mobile.server.AreaApi
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class WorkflowsTest {
    private val server = MockWebServer()
    private val tokens = MemoryTokenStore().apply { save(Tokens("a1", "r1")) }

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun api() = AreaApi(server.url("/").toString().trimEnd('/'), tokens = tokens)

    private fun workflow(enabled: Boolean) = """
        {"id":7,"name":"Rappel","enabled":$enabled,"created_at":"2026-12-13T10:00:00Z","nodes":[
          {"kind":"trigger","service":"timer","name":"every_n_minutes","parameters":{"minutes":5}},
          {"kind":"reaction","service":"gmail","name":"send_mail","parameters":{}},
          {"kind":"reaction","service":"discord","name":"send_message","parameters":{}}
        ]}
    """.trimIndent()

    @Test
    fun workflowsAreListedWithToken() = runTest {
        server.enqueue(MockResponse.Builder().body("[${workflow(true)}]").build())
        val list = loadWorkflows(api())!!
        assertEquals("Rappel", list.single().name)
        val request = server.takeRequest()
        assertEquals("/workflows", request.url.encodedPath)
        assertEquals("Bearer a1", request.headers["Authorization"])
    }

    @Test
    fun toggleSendsNewState() = runTest {
        server.enqueue(MockResponse.Builder().body(workflow(false)).build())
        val updated = setEnabled(api(), 7, false)!!
        assertEquals(false, updated.enabled)
        val request = server.takeRequest()
        assertEquals("PATCH", request.method)
        assertEquals("/workflows/7/enabled", request.url.encodedPath)
        assertEquals("""{"enabled":false}""", request.body?.utf8())
    }

    @Test
    fun refusedToggleGivesNull() = runTest {
        server.enqueue(MockResponse.Builder().code(404).body("""{"detail":"workflow_not_found"}""").build())
        assertNull(setEnabled(api(), 7, true))
    }

    @Test
    fun serverErrorGivesNull() = runTest {
        server.enqueue(MockResponse.Builder().code(500).body("oops").build())
        assertNull(loadWorkflows(api()))
    }

    @Test
    fun summaryShowsTriggerAndReactions() {
        val nodes = listOf(
            NodeInfo(NodeInfo.Kind.trigger, "timer", "every_n_minutes"),
            NodeInfo(NodeInfo.Kind.condition),
            NodeInfo(NodeInfo.Kind.reaction, "gmail", "send_mail"),
            NodeInfo(NodeInfo.Kind.reaction, "discord", "send_message"),
        )
        assertEquals("timer · every_n_minutes → gmail · send_mail, discord · send_message", summary(nodes))
        assertEquals("?", summary(emptyList()))
    }
}
