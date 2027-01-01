package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont

/**
 * Compact globe trigger opening a dropdown with all 8 region-neutral BCP 47 native names.
 * Zero flags or region labels.
 */
@Composable
fun LanguageMenu(
    currentLanguage: AppLanguage,
    onSelectLanguage: (AppLanguage) -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 32.dp,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    var expanded by remember { mutableStateOf(false) }
    val corner = if (size >= 34.dp) 9.dp else 8.dp
    val shape = RoundedCornerShape(corner)
    val menuDescription = strings.text("ui.common.languageMenuAria")

    Box(modifier = modifier) {
        Box(
            modifier = Modifier
                .size(size)
                .clip(shape)
                .background(theme.surfaceHover, shape)
                .border(0.8.dp, theme.borderHairline, shape)
                .clickable { expanded = true }
                .semantics { contentDescription = menuDescription }
                .testTag("languageMenu"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.Language,
                contentDescription = null,
                tint = theme.textSecondary,
                modifier = Modifier.size(if (size >= 34.dp) 18.dp else 16.dp),
            )
        }

        DropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
            modifier = Modifier
                .background(theme.backgroundElevated)
                .border(0.8.dp, theme.borderHairline, RoundedCornerShape(12.dp)),
        ) {
            AppLanguage.entries.forEach { choice ->
                val isSelected = choice == currentLanguage
                DropdownMenuItem(
                    text = {
                        Text(
                            text = choice.nativeName,
                            style = PianoFont.body(
                                size = 14.sp,
                                weight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                            ),
                            color = if (isSelected) theme.goldBright else theme.textPrimary,
                        )
                    },
                    trailingIcon = if (isSelected) {
                        {
                            Icon(
                                imageVector = Icons.Rounded.Check,
                                contentDescription = null,
                                tint = theme.goldBright,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    } else {
                        null
                    },
                    onClick = {
                        expanded = false
                        onSelectLanguage(choice)
                    },
                    modifier = Modifier.testTag("languageOption.${choice.code}"),
                )
            }
        }
    }
}
