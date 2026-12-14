package com.area.mobile.workflows

import com.area.mobile.api.models.NodeInfo
import com.area.mobile.api.models.RunResponse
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

class RunsTest {
    private val server = MockWebServer()
    private val tokens = MemoryTokenStore().apply { save(Tokens("a1", "r1")) }

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun api() = AreaApi(server.url("/").toString().trimEnd('/'), tokens = tokens)

    private val failedRun = """
        {"id":3,"status":"failed","error":"gmail.send_mail: account not connected",
         "started_at":"2026-12-14T09:00:00Z","finished_at":"2026-12-14T09:00:01Z",
         "node_values":{"trigger":{"date":"2026-12-14","minute":5},"node_1":{"result":"yes"}}}
    """.trimIndent()

    @Test
    fun runNowPostsWithToken() = runTest {
        server.enqueue(MockResponse.Builder().code(201).body(failedRun).build())
        val run = runNow(api(), 7)!!
        assertEquals(RunResponse.Status.failed, run.status)
        assertEquals("gmail.send_mail: account not connected", run.error)
        val request = server.takeRequest()
        assertEquals("POST", request.method)
        assertEquals("/workflows/7/run", request.url.encodedPath)
        assertEquals("Bearer a1", request.headers["Authorization"])
    }

    @Test
    fun historyIsListed() = runTest {
        server.enqueue(MockResponse.Builder().body("[$failedRun]").build())
        assertEquals(listOf(3), loadRuns(api(), 7)!!.map { it.id })
        assertEquals("/workflows/7/runs", server.takeRequest().url.encodedPath)
    }

    @Test
    fun refusedRunGivesNull() = runTest {
        server.enqueue(MockResponse.Builder().code(404).body("""{"detail":"workflow_not_found"}""").build())
        assertNull(runNow(api(), 7))
        server.enqueue(MockResponse.Builder().code(500).body("oops").build())
        assertNull(loadRuns(api(), 7))
    }

    @Test
    fun nodeValuesFollowPositions() = runTest {
        server.enqueue(MockResponse.Builder().body("[$failedRun]").build())
        val run = loadRuns(api(), 7)!!.single()
        val trigger = NodeInfo(NodeInfo.Kind.trigger, "timer", "every_n_minutes")
        val condition = NodeInfo(NodeInfo.Kind.condition)
        val reaction = NodeInfo(NodeInfo.Kind.reaction, "gmail", "send_mail")
        assertEquals(mapOf("date" to "2026-12-14", "minute" to "5"), nodeValues(run, 0, trigger))
        assertEquals(mapOf("result" to "yes"), nodeValues(run, 1, condition))
        assertNull(nodeValues(run, 2, reaction))
    }

    @Test
    fun failedNodeFollowsChosenBranch() = runTest {
        server.enqueue(MockResponse.Builder().body("[$failedRun]").build())
        val run = loadRuns(api(), 7)!!.single()
        val nodes = listOf(
            NodeInfo(NodeInfo.Kind.trigger, "timer", "every_n_minutes"),
            NodeInfo(NodeInfo.Kind.condition),
            NodeInfo(NodeInfo.Kind.reaction, "discord", "send_message", branch = NodeInfo.Branch.no),
            NodeInfo(NodeInfo.Kind.reaction, "gmail", "send_mail", branch = NodeInfo.Branch.yes),
        )
        assertEquals(3, failedNode(run, nodes))
        assertNull(failedNode(run.copy(status = RunResponse.Status.succeeded), nodes))
    }
}
