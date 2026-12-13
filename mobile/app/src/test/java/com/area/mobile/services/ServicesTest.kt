package com.area.mobile.services

import com.area.mobile.server.AreaApi
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class ServicesTest {
    private val server = MockWebServer()

    @Before
    fun start() = server.start()

    @After
    fun stop() = server.close()

    private fun api() = AreaApi(server.url("/").toString().trimEnd('/'))

    private val about = """
        {"client":{"host":"10.0.0.2"},"server":{"current_time":1765000000,"services":[
          {"name":"timer","description":"Heure","oauth":null,
           "actions":[{"name":"every_day","description":"Chaque jour","params":[{"name":"time","type":"string","description":"HH:MM","required":true}],"outputs":["date"]}],
           "reactions":[]},
          {"name":"gmail","description":"Gmail","oauth":"google","actions":[],
           "reactions":[{"name":"send_mail","description":"Envoie un mail","params":[]}]}
        ]}}
    """.trimIndent()

    @Test
    fun servicesAreRead() = runTest {
        server.enqueue(MockResponse.Builder().body(about).build())
        val services = loadServices(api())!!
        assertEquals(listOf("timer", "gmail"), services.map { it.name })
        assertEquals("every_day", services[0].actions.single().name)
        assertEquals("google", services[1].oauth)
        assertEquals("send_mail", services[1].reactions.single().name)
        assertEquals("/about.json", server.takeRequest().url.encodedPath)
    }

    @Test
    fun serverErrorGivesNull() = runTest {
        server.enqueue(MockResponse.Builder().code(500).body("oops").build())
        assertNull(loadServices(api()))
    }

    @Test
    fun unreachableGivesNull() = runTest {
        val api = api()
        server.close()
        assertNull(loadServices(api))
    }
}
