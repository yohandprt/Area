package com.area.mobile.auth

import com.area.mobile.server.AreaApi
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class SessionTest {
    private val server = MockWebServer()
    private val http = OkHttpClient()
    private val tokens = MemoryTokenStore()
    private var loggedOut = false

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun api() = AreaApi(server.url("/").toString().trimEnd('/'), http, tokens) { loggedOut = true }

    private fun json(code: Int, body: String) = MockResponse.Builder().code(code).body(body).build()

    private fun tokensBody(access: String, refresh: String) =
        """{"access_token":"$access","refresh_token":"$refresh","token_type":"bearer"}"""

    @Test
    fun loginSavesTokens() = runTest {
        server.enqueue(json(200, tokensBody("a1", "r1")))
        assertNull(login(api(), tokens, " me@example.com ", "password1"))
        assertEquals(Tokens("a1", "r1"), tokens.read())
        val body = server.takeRequest().body?.utf8().orEmpty()
        assertTrue(body.contains("\"email\":\"me@example.com\""))
    }

    @Test
    fun loginErrorsAreTranslated() = runTest {
        val cases = mapOf(
            401 to AuthError.INVALID_CREDENTIALS,
            403 to AuthError.EMAIL_NOT_CONFIRMED,
            429 to AuthError.TOO_MANY_ATTEMPTS,
            422 to AuthError.INVALID_INPUT,
            500 to AuthError.UNEXPECTED,
        )
        cases.forEach { (code, expected) ->
            server.enqueue(json(code, """{"detail":"x"}"""))
            assertEquals(expected, login(api(), tokens, "me@example.com", "password1"))
        }
        assertNull(tokens.read())
    }

    @Test
    fun registerReportsTakenEmail() = runTest {
        server.enqueue(json(201, """{"id":1,"email":"me@example.com"}"""))
        assertNull(register(api(), "me@example.com", "password1"))
        server.enqueue(json(409, """{"detail":"email_already_registered"}"""))
        assertEquals(AuthError.EMAIL_TAKEN, register(api(), "me@example.com", "password1"))
    }

    @Test
    fun unreachableServer() = runTest {
        val api = api()
        server.close()
        assertEquals(AuthError.UNREACHABLE, login(api, tokens, "me@example.com", "password1"))
    }

    @Test
    fun expiredTokenIsRenewedOnce() = runTest {
        tokens.save(Tokens("old", "r1"))
        server.enqueue(json(401, """{"detail":"not_authenticated"}"""))
        server.enqueue(json(200, tokensBody("new", "r2")))
        server.enqueue(json(200, """{"id":1,"email":"me@example.com"}"""))

        assertEquals("me@example.com", currentEmail(api()))
        assertEquals("Bearer old", server.takeRequest().headers["Authorization"])
        val refresh = server.takeRequest()
        assertEquals("/auth/refresh", refresh.url.encodedPath)
        assertTrue(refresh.body?.utf8().orEmpty().contains("\"refresh_token\":\"r1\""))
        assertEquals("Bearer new", server.takeRequest().headers["Authorization"])
        assertEquals(Tokens("new", "r2"), tokens.read())
        assertFalse(loggedOut)
    }

    @Test
    fun rejectedRefreshLogsOut() = runTest {
        tokens.save(Tokens("old", "r1"))
        server.enqueue(json(401, """{"detail":"not_authenticated"}"""))
        server.enqueue(json(401, """{"detail":"invalid_refresh_token"}"""))

        assertNull(currentEmail(api()))
        assertNull(tokens.read())
        assertTrue(loggedOut)
        assertEquals(2, server.requestCount)
    }

    @Test
    fun unreachableRefreshKeepsSession() = runTest {
        tokens.save(Tokens("old", "r1"))
        server.enqueue(json(401, """{"detail":"not_authenticated"}"""))
        server.enqueue(MockResponse.Builder().onResponseStart(mockwebserver3.SocketEffect.ShutdownConnection).build())

        assertNull(currentEmail(api()))
        assertEquals(Tokens("old", "r1"), tokens.read())
        assertFalse(loggedOut)
    }

    @Test
    fun noTokenNoHeader() = runTest {
        server.enqueue(json(200, tokensBody("a1", "r1")))
        login(api(), tokens, "me@example.com", "password1")
        assertNull(server.takeRequest().headers["Authorization"])
    }
}

// Stockage en mémoire pour les tests
class MemoryTokenStore : TokenStore {
    private var tokens: Tokens? = null

    override fun read() = tokens

    override fun save(tokens: Tokens) {
        this.tokens = tokens
    }

    override fun clear() {
        tokens = null
    }
}
