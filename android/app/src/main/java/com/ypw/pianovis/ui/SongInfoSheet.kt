package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCard

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SongInfoSheet(
    song: UiSongSummary,
    language: AppLanguage,
    composerSongCount: Int,
    onToggleFavorite: (String) -> Unit,
    onOpenComposerSongs: (composerName: String, composerKey: String) -> Unit,
    onDismiss: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val closeDesc = strings.text("ui.songInfoDrawer.closeAria")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = theme.background,
        contentColor = theme.textPrimary,
    ) {
        SyncSheetSystemBars(isDarkTheme = theme.isDark, navBarColor = theme.background)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Sheet header bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = strings.text("ui.songInfoDrawer.title"),
                    style = PianoFont.display(18.sp, FontWeight.Bold),
                    color = theme.textPrimary,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(theme.surfaceHover)
                        .clickable(onClick = onDismiss)
                        .semantics { contentDescription = closeDesc }
                        .testTag("songInfo.close"),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = null,
                        tint = theme.textSecondary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }

            // Header card: pills + favorite + title + clickable composer pill
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .glassCard(theme = theme, cornerRadius = 18.dp, goldBorder = true)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                ) {
                    Text(
                        text = UiFormatters.categoryBadge(song.category, strings),
                        style = PianoFont.body(11.sp, FontWeight.Bold),
                        color = theme.goldBright,
                        modifier = Modifier
                            .background(theme.goldSoft, CircleShape)
                            .padding(horizontal = 9.dp, vertical = 3.dp),
                    )
                    Text(
                        text = strings.text("ui.home.gradeLabel", mapOf("grade" to song.difficulty.toString())),
                        style = PianoFont.body(11.sp, FontWeight.SemiBold),
                        color = theme.textSecondary,
                        modifier = Modifier
                            .background(theme.surfaceHover, CircleShape)
                            .padding(horizontal = 9.dp, vertical = 3.dp),
                    )
                    if (!song.year.isNullOrBlank()) {
                        Text(
                            text = song.year,
                            style = PianoFont.mono(11.sp),
                            color = theme.textMuted,
                        )
                    }
                    Spacer(modifier = Modifier.weight(1f))
                    FavoriteIconButton(
                        songId = song.id,
                        isFavorite = song.isFavorite,
                        onClick = { onToggleFavorite(song.id) },
                        size = 38.dp,
                    )
                }

                Text(
                    text = song.title,
                    style = PianoFont.display(22.sp, FontWeight.Bold),
                    color = theme.textPrimary,
                )

                if (song.subtitle.isNotBlank() && song.subtitle != song.title) {
                    Text(
                        text = song.subtitle,
                        style = PianoFont.body(13.5.sp, FontWeight.Medium),
                        color = theme.textSecondary,
                    )
                }

                if (song.composer.isNotBlank()) {
                    Row(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(theme.goldSoft)
                            .border(0.9.dp, theme.borderGold, CircleShape)
                            .clickable {
                                onDismiss()
                                onOpenComposerSongs(song.composer, song.composerKey)
                            }
                            .padding(horizontal = 13.dp, vertical = 8.dp)
                            .testTag("openComposerSongs"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = song.composer,
                            style = PianoFont.body(13.5.sp, FontWeight.SemiBold),
                            color = theme.goldBright,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (composerSongCount > 0) {
                            Text(
                                text = UiFormatters.formatSongCount(composerSongCount, strings),
                                style = PianoFont.body(11.sp),
                                color = theme.goldBright.copy(alpha = 0.85f),
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = theme.goldBright,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }

                if (!song.eraOrStyle.isNullOrBlank()) {
                    Text(
                        text = song.eraOrStyle,
                        style = PianoFont.body(12.5.sp),
                        color = theme.textMuted,
                    )
                }
            }

            // 3x3 musical parameters grid
            val statCells = listOf(
                strings.text("ui.home.keyLabel") to song.keySignatureLabel,
                strings.text("ui.visualizer.timeShort") to "${song.timeSignatureNumerator}/${song.timeSignatureDenominator}",
                strings.text("ui.songInfoDrawer.tempoLabel") to "${song.bpm.toInt()} BPM",
                strings.text("ui.songInfoDrawer.durationLabel") to UiFormatters.formatDuration(song.durationSec),
                strings.text("ui.songInfoDrawer.measuresLabel") to (song.measureCount.takeIf { it > 0 }?.toString() ?: "—"),
                strings.text("ui.songInfoDrawer.notesLabel") to (song.noteCount.takeIf { it > 0 }?.toString() ?: "—"),
                strings.text("ui.songInfoDrawer.rangeLabel") to song.pitchRangeLabel.ifBlank { "—" },
                strings.text("ui.songInfoDrawer.tempoMarkingLabel") to song.tempoMarking.ifBlank { "—" },
                strings.text("ui.songInfoDrawer.opusLabel") to song.catalogOpus.ifBlank { "—" },
            )
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                statCells.chunked(3).forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        rowItems.forEach { (label, value) ->
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .glassCard(theme = theme, cornerRadius = 12.dp)
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(3.dp),
                            ) {
                                Text(
                                    text = label,
                                    style = PianoFont.body(10.sp, FontWeight.Medium),
                                    color = theme.textMuted,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    text = value,
                                    style = PianoFont.body(12.5.sp, FontWeight.SemiBold),
                                    color = theme.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
            }

            // Names & original language section
            val hasNames = (language.isChinese && song.officialZh.isNotBlank()) ||
                song.officialEn.isNotBlank() ||
                song.originalTitle.isNotBlank() ||
                song.originalLang.isNotBlank() ||
                song.aliases.isNotEmpty()
            if (hasNames) {
                SectionHeading(strings.text("ui.songInfoDrawer.sectionNames"))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .glassCard(theme = theme, cornerRadius = 14.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(7.dp),
                ) {
                    if (language.isChinese && song.officialZh.isNotBlank()) {
                        InfoNameRow(strings.text("ui.songInfoDrawer.officialZhLabel"), song.officialZh)
                    }
                    if (song.officialEn.isNotBlank()) {
                        InfoNameRow(strings.text("ui.songInfoDrawer.officialEnLabel"), song.officialEn)
                    }
                    if (song.originalTitle.isNotBlank()) {
                        InfoNameRow(strings.text("ui.songInfoDrawer.originalLabel"), song.originalTitle)
                    }
                    if (song.originalLang.isNotBlank()) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = strings.text("native.originalLanguage"),
                                style = PianoFont.body(12.sp, FontWeight.Medium),
                                color = theme.textMuted,
                                modifier = Modifier.width(88.dp),
                            )
                            Text(
                                text = song.originalLang,
                                style = PianoFont.body(11.5.sp, FontWeight.SemiBold),
                                color = theme.goldBright,
                                modifier = Modifier
                                    .background(theme.goldSoft, CircleShape)
                                    .border(0.7.dp, theme.borderGold, CircleShape)
                                    .padding(horizontal = 9.dp, vertical = 3.dp),
                            )
                        }
                    }
                    if (song.aliases.isNotEmpty()) {
                        InfoNameRow(strings.text("ui.songInfoDrawer.popularLabel"), song.aliases.joinToString(" / "))
                    }
                }
            }

            // Technique focus tags
            if (song.techniqueFocus.isNotEmpty()) {
                SectionHeading(strings.text("ui.songInfoDrawer.techniqueFocus"))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    verticalArrangement = Arrangement.spacedBy(7.dp),
                ) {
                    song.techniqueFocus.forEach { tag ->
                        Text(
                            text = tag,
                            style = PianoFont.body(12.sp, FontWeight.Medium),
                            color = theme.goldBright,
                            modifier = Modifier
                                .background(theme.goldSoft, CircleShape)
                                .border(0.8.dp, theme.borderGold, CircleShape)
                                .padding(horizontal = 11.dp, vertical = 5.dp),
                        )
                    }
                }
            }

            // Background & notes (detailedIntro)
            if (song.detailedIntro.isNotBlank()) {
                SectionHeading(strings.text("ui.songInfoDrawer.sectionIntro"))
                Text(
                    text = song.detailedIntro,
                    style = PianoFont.body(13.5.sp),
                    color = theme.textSecondary,
                    lineHeight = 21.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .glassCard(theme = theme, cornerRadius = 14.dp)
                        .padding(14.dp),
                )
            }

            // Practice tips
            if (song.practiceTips.isNotEmpty()) {
                SectionHeading(strings.text("ui.songInfoDrawer.sectionTips"))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .glassCard(theme = theme, cornerRadius = 14.dp)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    song.practiceTips.forEachIndexed { idx, tip ->
                        Row(
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(20.dp)
                                    .background(theme.goldSoft, CircleShape),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = (idx + 1).toString(),
                                    style = PianoFont.mono(10.5.sp, FontWeight.Bold),
                                    color = theme.goldBright,
                                )
                            }
                            Text(
                                text = tip,
                                style = PianoFont.body(13.sp),
                                color = theme.textSecondary,
                                lineHeight = 19.sp,
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionHeading(text: String) {
    val theme = LocalPianoTheme.current
    Text(
        text = text,
        style = PianoFont.body(11.5.sp, FontWeight.Bold),
        color = theme.gold,
        letterSpacing = 0.6.sp,
    )
}

@Composable
private fun InfoNameRow(label: String, value: String) {
    val theme = LocalPianoTheme.current
    Row(verticalAlignment = Alignment.Top) {
        Text(
            text = label,
            style = PianoFont.body(12.sp, FontWeight.Medium),
            color = theme.textMuted,
            modifier = Modifier.width(88.dp),
        )
        Text(
            text = value,
            style = PianoFont.body(12.5.sp),
            color = theme.textPrimary,
            modifier = Modifier.weight(1f),
        )
    }
}
