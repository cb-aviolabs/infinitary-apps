package com.getinfinitary.app

import android.app.Application
import com.getinfinitary.kit.PhoneTaskTime
import kotlinx.serialization.json.Json
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.unit.dp
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.ParameterizedRobolectricTestRunner.Parameters
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = Application::class, sdk = [35], qualifiers = "w360dp-h800dp-xxhdpi")
class TimelineTotalsPicturesTest(private val language: String) : PhoneScreenFixture() {
    init { RuntimeEnvironment.setQualifiers("+$language") }

    @Test fun picture() {
        val time = PhoneTaskTime.read(Json.parseToJsonElement(
            """{"from": 0, "to": 9000000, "open": true, "lanes": [
              {"lane": "working", "spans": [{"from": 600000, "to": 3000000}], "totalMs": 2400000},
              {"lane": "checks", "spans": [{"from": 3000000, "to": 4800000}], "totalMs": 1800000},
              {"lane": "review", "spans": [], "totalMs": 0},
              {"lane": "waiting-on-work", "spans": [{"from": 0, "to": 2400000}], "totalMs": 2400000},
              {"lane": "waiting-for-start", "spans": [{"from": 0, "to": 3600000}], "totalMs": 3600000},
              {"lane": "waiting-in-line", "spans": [{"from": 4800000, "to": 9000000}], "totalMs": 4200000},
              {"lane": "merging", "spans": [], "totalMs": 0}]}""",
        ))!!
        compose.setContent { PhoneLook(dark = false) { androidx.compose.foundation.layout.Column(androidx.compose.ui.Modifier.padding(16.dp)) { TimelineContent(time) } } }
        compose.waitForIdle()
        picture("timeline-totals-$language")
    }

    companion object {
        @JvmStatic @Parameters(name = "{0}") fun cases(): List<Array<Any>> = listOf(arrayOf("fr"), arrayOf("pl"), arrayOf("en"))
    }
}
