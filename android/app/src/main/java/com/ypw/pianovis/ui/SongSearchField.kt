package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import kotlinx.coroutines.delay

/**
 * Dismisses the soft keyboard immediately on vertical scroll while preserving confirmed query text.
 */
@Composable
fun rememberScrollToDismissKeyboardConnection(
    focusManager: FocusManager = LocalFocusManager.current,
): NestedScrollConnection {
    val keyboardController = LocalSoftwareKeyboardController.current
    return remember(focusManager, keyboardController) {
        object : NestedScrollConnection {
            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                if (source == NestedScrollSource.UserInput && kotlin.math.abs(available.y) > 2f) {
                    focusManager.clearFocus()
                    keyboardController?.hide()
                }
                return Offset.Zero
            }
        }
    }
}

/**
 * Debounced (150ms) search bar preserving confirmed text across focus dismissal and redraws.
 */
@Composable
fun SongSearchField(
    query: String,
    onQueryChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    height: Dp = 40.dp,
    debounceMs: Long = 150L,
    testTag: String = "searchField",
    clearContentDescription: String? = null,
    onFocusChanged: ((Boolean) -> Unit)? = null,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val currentOnQueryChange by rememberUpdatedState(onQueryChange)

    var textValue by remember { mutableStateOf(query) }
    var isFocused by remember { mutableStateOf(false) }

    // Synchronize external resets (e.g., Clear Filters) back into the field.
    LaunchedEffect(query) {
        if (query != textValue && !isFocused) {
            textValue = query
        } else if (query.isEmpty() && textValue.isNotEmpty() && !isFocused) {
            textValue = ""
        }
    }

    // 150ms debounce for typing; immediate dispatch when cleared.
    LaunchedEffect(textValue) {
        if (textValue == query) return@LaunchedEffect
        if (textValue.isEmpty()) {
            currentOnQueryChange("")
            return@LaunchedEffect
        }
        delay(debounceMs)
        currentOnQueryChange(textValue)
    }

    val shape = RoundedCornerShape(12.dp)
    val clearLabel = clearContentDescription ?: strings.text("ui.home.clearSearch")
    val searchAria = strings.text("ui.home.searchAria")

    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(shape)
            .background(theme.surface, shape)
            .border(
                width = if (isFocused) 1.2.dp else 0.9.dp,
                color = if (isFocused) theme.borderGold else theme.borderHairline,
                shape = shape,
            )
            .padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = Icons.Rounded.Search,
            contentDescription = null,
            tint = theme.gold,
            modifier = Modifier.size(18.dp),
        )
        Spacer(modifier = Modifier.width(8.dp))
        Box(
            modifier = Modifier.weight(1f),
            contentAlignment = Alignment.CenterStart,
        ) {
            if (textValue.isEmpty()) {
                Text(
                    text = placeholder,
                    style = PianoFont.body(13.5.sp, FontWeight.Normal),
                    color = theme.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            BasicTextField(
                value = textValue,
                onValueChange = { next -> textValue = next },
                singleLine = true,
                textStyle = PianoFont.body(13.5.sp, FontWeight.Normal).copy(color = theme.textPrimary),
                cursorBrush = SolidColor(theme.goldBright),
                keyboardOptions = KeyboardOptions(
                    capitalization = KeyboardCapitalization.None,
                    autoCorrectEnabled = false,
                    imeAction = ImeAction.Search,
                ),
                keyboardActions = KeyboardActions(
                    onSearch = {
                        currentOnQueryChange(textValue)
                        focusManager.clearFocus()
                        keyboardController?.hide()
                    }
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .onFocusChanged { state ->
                        isFocused = state.isFocused
                        onFocusChanged?.invoke(state.isFocused)
                        if (!state.isFocused && textValue != query) {
                            currentOnQueryChange(textValue)
                        }
                    }
                    .semantics { contentDescription = searchAria }
                    .testTag(testTag),
            )
        }
        if (textValue.isNotEmpty()) {
            Spacer(modifier = Modifier.width(6.dp))
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .clickable {
                        textValue = ""
                        currentOnQueryChange("")
                    }
                    .semantics { contentDescription = clearLabel }
                    .testTag("${testTag}.clear"),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = null,
                    tint = theme.textMuted,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}
