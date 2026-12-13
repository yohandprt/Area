package com.area.mobile.server

import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class ServerTest {
    private val server = MockWebServer()
    private val http = OkHttpClient()

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun url() = server.url("/").toString()

    @Test
    fun normalizeKeepsHostAndPort() {
        assertEquals("http://192.168.1.10:8080", normalizeServerUrl("  http://192.168.1.10:8080/ "))
        assertEquals("https://area.example", normalizeServerUrl("https://area.example"))
    }

    @Test
    fun normalizeRejectsBadAddresses() {
        listOf("", "192.168.1.10:8080", "ftp://area.example", "http://", "http://a b", "http://user@area.example", "http://area.example/api")
            .forEach { assertNull(it, normalizeServerUrl(it)) }
    }

    @Test
    fun pingOk() = runTest {
        server.enqueue(MockResponse.Builder().body("""{"status":"ok"}""").build())
        assertEquals(PingResult.OK, checkServer(url(), http))
        assertEquals("/ping", server.takeRequest().url.encodedPath)
    }

    @Test
    fun pingUnexpectedStatus() = runTest {
        server.enqueue(MockResponse.Builder().body("""{"status":"down"}""").build())
        assertEquals(PingResult.UNEXPECTED, checkServer(url(), http))
    }

    @Test
    fun pingUnexpectedCodeOrBody() = runTest {
        server.enqueue(MockResponse.Builder().code(500).build())
        assertEquals(PingResult.UNEXPECTED, checkServer(url(), http))
        server.enqueue(MockResponse.Builder().body("<html>not area</html>").build())
        assertEquals(PingResult.UNEXPECTED, checkServer(url(), http))
    }

    @Test
    fun pingUnreachable() = runTest {
        val address = url()
        server.close()
        assertEquals(PingResult.UNREACHABLE, checkServer(address, http))
    }

    @Test
    fun pingInvalidUrl() = runTest {
        assertEquals(PingResult.INVALID_URL, checkServer("localhost:8080", http))
    }
}
