package com.ypw.pianovis.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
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
fun SettingsSheet(
    language: AppLanguage,
    settings: UiVisualizerSettings,
    playback: UiPlaybackHudState,
    libraryInfo: UiLibraryInfo?,
    totalCatalogCount: Int,
    appVersionLabel: String,
    callbacks: PianoVisUiCallbacks,
    onDismiss: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var showCreditsExpanded by remember { mutableStateOf(false) }

    val closeDesc = strings.text("ui.settingsDrawer.closeAria")
    val canReset = playback.cameraAdjusted || settings.canResetVisualDefaults
    val dynamicSongCount = libraryInfo?.songCount ?: totalCatalogCount
    val sources = libraryInfo?.sources.orEmpty()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = theme.background,
        contentColor = theme.textPrimary,
        contentWindowInsets = { pianoContentInsets() },
    ) {
        SyncSheetSystemBars(isDarkTheme = theme.isDark, navBarColor = theme.background)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = strings.text("ui.settingsDrawer.title"),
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
                        .testTag("settings.close"),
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

            // Language selector row (8 region-neutral BCP 47 languages)
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = strings.text("ui.common.langSelectLabel"),
                    style = PianoFont.body(13.5.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    text = language.nativeName,
                    style = PianoFont.body(12.5.sp),
                    color = theme.textSecondary,
                )
                LanguageMenu(
                    currentLanguage = language,
                    onSelectLanguage = callbacks.onSelectLanguage,
                    size = 32.dp,
                )
            }

            // Quick visual presets (Concert / Practice / Sight-Read) + Reset defaults
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("ui.settingsDrawer.sectionPresets"),
                        style = PianoFont.body(12.sp, FontWeight.Bold),
                        color = theme.gold,
                        modifier = Modifier.weight(1f),
                    )
                    Row(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(if (canReset) theme.goldSoft else Color.Transparent)
                            .clickable(enabled = canReset) {
                                callbacks.onResetVisualDefaults()
                                callbacks.onResetCamera()
                            }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                            .testTag("settings.resetDefaults"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = null,
                            tint = if (canReset) theme.goldBright else theme.textMuted,
                            modifier = Modifier.size(14.dp),
                        )
                        Text(
                            text = strings.text("ui.settingsDrawer.resetDefaultsBtn"),
                            style = PianoFont.body(12.sp, FontWeight.SemiBold),
                            color = if (canReset) theme.goldBright else theme.textMuted,
                        )
                    }
                }
                val activePreset = settings.activePreset
                SegmentedOptionRow(
                    items = UiSettingsPreset.entries,
                    selected = activePreset,
                    labelOf = { UiFormatters.presetLabel(it, strings) },
                    onSelect = { preset ->
                        callbacks.onApplySettingsPreset(preset)
                        callbacks.onResetCamera()
                    },
                    tagPrefix = "settings.preset",
                )
            }

            // 1. Stage & Camera section
            SettingsCard(title = strings.text("ui.settingsDrawer.sectionStage")) {
                Text(
                    text = strings.text("ui.settingsDrawer.cameraLabel"),
                    style = PianoFont.body(13.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                )
                SegmentedOptionRow(
                    items = UiCameraPreset.entries,
                    selected = settings.cameraPreset,
                    labelOf = { UiFormatters.cameraLabel(it, strings) },
                    onSelect = { preset ->
                        callbacks.onUpdateSettings { it.copy(cameraPreset = preset) }
                        callbacks.onResetCamera()
                    },
                    tagPrefix = "settings.camera",
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 34.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(theme.goldSoft)
                        .border(0.8.dp, theme.borderGold, RoundedCornerShape(8.dp))
                        .clickable(onClick = callbacks.onResetCamera)
                        .padding(horizontal = 8.dp, vertical = 6.dp)
                        .testTag("settings.resetCamera"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = null,
                        tint = theme.goldBright,
                        modifier = Modifier.size(14.dp),
                    )
                    Text(
                        text = strings.text("ui.settingsDrawer.cameraResetBtn"),
                        style = PianoFont.body(12.sp, FontWeight.SemiBold),
                        color = theme.goldBright,
                    )
                }

                HorizontalDivider(color = theme.borderSubtle)

                SettingsToggleRow(
                    title = strings.text("ui.settingsDrawer.handsLabel"),
                    subtitle = strings.text("ui.settingsDrawer.handsDesc"),
                    checked = settings.showHands,
                    onCheckedChange = { v -> callbacks.onUpdateSettings { it.copy(showHands = v) } },
                )

                HorizontalDivider(color = theme.borderSubtle)

                SettingsSliderRow(
                    title = strings.text("ui.settingsDrawer.fallRate"),
                    valueText = UiFormatters.formatShortSpeed(settings.waterfallSpeed),
                    value = settings.waterfallSpeed.coerceIn(0.5f, 2.0f),
                    range = 0.5f..2.0f,
                    onValueChange = { v -> callbacks.onUpdateSettings { it.copy(waterfallSpeed = v) } },
                )
            }

            // 2. Notation & Keyboard section
            SettingsCard(title = strings.text("ui.settingsDrawer.sectionNotation")) {
                Text(
                    text = strings.text("ui.settingsDrawer.sectionKeyLabels"),
                    style = PianoFont.body(13.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                )
                SegmentedOptionRow(
                    items = UiKeyLabelMode.entries,
                    selected = settings.keyLabelMode,
                    labelOf = { UiFormatters.keyLabelChoice(it, strings) },
                    onSelect = { mode -> callbacks.onUpdateSettings { it.copy(keyLabelMode = mode) } },
                    tagPrefix = "settings.keyLabel",
                )

                HorizontalDivider(color = theme.borderSubtle)

                Text(
                    text = strings.text("ui.settingsDrawer.sectionBadge"),
                    style = PianoFont.body(13.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                )
                SegmentedOptionRow(
                    items = UiNoteBadgeMode.entries,
                    selected = settings.noteBadgeMode,
                    labelOf = { UiFormatters.noteBadgeShortLabel(it, strings) },
                    onSelect = { mode -> callbacks.onUpdateSettings { it.copy(noteBadgeMode = mode) } },
                    tagPrefix = "settings.badge",
                )

                HorizontalDivider(color = theme.borderSubtle)

                SettingsToggleRow(
                    title = strings.text("ui.settingsDrawer.dynamicsLabel"),
                    subtitle = strings.text("ui.settingsDrawer.dynamicsDesc"),
                    checked = settings.showDynamics,
                    onCheckedChange = { v -> callbacks.onUpdateSettings { it.copy(showDynamics = v) } },
                )

                HorizontalDivider(color = theme.borderSubtle)

                SettingsToggleRow(
                    title = strings.text("ui.common.sustainPedal"),
                    subtitle = strings.text("ui.settingsDrawer.pedalDesc"),
                    checked = settings.showPedal,
                    onCheckedChange = { v -> callbacks.onUpdateSettings { it.copy(showPedal = v) } },
                )

                HorizontalDivider(color = theme.borderSubtle)

                SettingsToggleRow(
                    title = strings.text("ui.settingsDrawer.showLyricsBarLabel"),
                    subtitle = strings.text("ui.settingsDrawer.showLyricsBarDesc"),
                    checked = settings.showLyricsBar,
                    onCheckedChange = { v -> callbacks.onUpdateSettings { it.copy(showLyricsBar = v) } },
                )
            }

            // 3. Solfège & Vocal section
            SettingsCard(title = strings.text("ui.settingsDrawer.sectionVocalLyrics")) {
                Text(
                    text = strings.text("ui.settingsDrawer.solfegeSystemLabel"),
                    style = PianoFont.body(13.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                )
                SegmentedOptionRow(
                    items = UiSolfegeSystem.entries,
                    selected = settings.solfegeSystem,
                    labelOf = {
                        if (it == UiSolfegeSystem.FIXED) strings.text("ui.settingsDrawer.fixedDoOption")
                        else strings.text("ui.settingsDrawer.movableDoOption")
                    },
                    onSelect = { sys -> callbacks.onUpdateSettings { it.copy(solfegeSystem = sys) } },
                    tagPrefix = "settings.solfegeSystem",
                )

                HorizontalDivider(color = theme.borderSubtle)

                Text(
                    text = strings.text("ui.settingsDrawer.vocalModeLabel"),
                    style = PianoFont.body(13.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                )
                SegmentedOptionRow(
                    items = UiVocalSolfegeMode.entries,
                    selected = settings.vocalSolfegeMode,
                    labelOf = {
                        when (it) {
                            UiVocalSolfegeMode.OFF -> strings.text("ui.common.off")
                            UiVocalSolfegeMode.FIXED -> strings.text("ui.settingsDrawer.fixedDoOption")
                            UiVocalSolfegeMode.MOVABLE -> strings.text("ui.settingsDrawer.movableDoOption")
                        }
                    },
                    onSelect = { mode -> callbacks.onUpdateSettings { it.copy(vocalSolfegeMode = mode) } },
                    tagPrefix = "settings.vocalMode",
                )

                if (settings.vocalSolfegeMode != UiVocalSolfegeMode.OFF) {
                    HorizontalDivider(color = theme.borderSubtle)

                    SettingsSliderRow(
                        title = strings.text("ui.settingsDrawer.vocalVolumeLabel"),
                        valueText = "${(settings.vocalVolume * 100).toInt()}%",
                        value = settings.vocalVolume.coerceIn(0f, 1f),
                        range = 0f..1f,
                        onValueChange = { v -> callbacks.onUpdateSettings { it.copy(vocalVolume = v) } },
                    )
                }
            }

            // 4. Audio Engine section
            SettingsCard(title = strings.text("ui.settingsDrawer.sectionAudio")) {
                SettingsSliderRow(
                    title = strings.text("ui.settingsDrawer.masterVolumeLabel"),
                    valueText = "${(settings.volume * 100).toInt()}%",
                    value = settings.volume.coerceIn(0f, 1f),
                    range = 0f..1f,
                    onValueChange = { v -> callbacks.onUpdateSettings { it.copy(volume = v) } },
                )

                HorizontalDivider(color = theme.borderSubtle)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("ui.settingsDrawer.engineModeLabel"),
                        style = PianoFont.body(13.sp, FontWeight.SemiBold),
                        color = theme.textPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    if (playback.isLoadingSamples) {
                        Text(
                            text = strings.text(
                                "ui.settingsDrawer.engineLoading",
                                mapOf(
                                    "loaded" to playback.loadedSamples.toString(),
                                    "total" to playback.totalSamples.toString(),
                                ),
                            ),
                            style = PianoFont.mono(10.5.sp),
                            color = theme.goldBright,
                        )
                    }
                }
                SegmentedOptionRow(
                    items = UiAudioEngineMode.entries,
                    selected = settings.audioEngineMode,
                    labelOf = {
                        when (it) {
                            UiAudioEngineMode.SALAMANDER -> strings.text("ui.settingsDrawer.engineSalamander")
                            UiAudioEngineMode.SYNTH -> strings.text("ui.settingsDrawer.engineSynth")
                        }
                    },
                    onSelect = { mode -> callbacks.onUpdateSettings { it.copy(audioEngineMode = mode) } },
                    tagPrefix = "settings.engine",
                )
            }

            // 5. Library Manager entry (shows live library badge/name/count/size summary matching iOS)
            SettingsCard(title = strings.text("native.scoreLibrary")) {
                val isExternal = libraryInfo?.isExternal == true
                val libBadgeColor = if (isExternal) theme.goldBright else theme.emerald
                val libBadgeText = if (isExternal) {
                    strings.text("native.externalLibrary")
                } else {
                    strings.text("native.builtInLibrary")
                }
                val libName = libraryInfo?.name?.ifBlank { strings.text("native.builtInLibrary") }
                    ?: strings.text("native.builtInLibrary")
                val sizeLabel = UiFormatters.formatFileSize(libraryInfo?.fileSizeBytes ?: 0L)
                val countLabel = if (dynamicSongCount > 0) {
                    UiFormatters.formatSongCount(dynamicSongCount, strings)
                } else {
                    strings.text("native.builtInLibrary")
                }

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = libBadgeText,
                            style = PianoFont.body(10.5.sp, FontWeight.Bold),
                            color = libBadgeColor,
                            modifier = Modifier
                                .background(libBadgeColor.copy(alpha = 0.14f), CircleShape)
                                .border(0.7.dp, libBadgeColor.copy(alpha = 0.35f), CircleShape)
                                .padding(horizontal = 8.dp, vertical = 2.5.dp),
                        )
                        Text(
                            text = libName,
                            style = PianoFont.body(13.sp, FontWeight.SemiBold),
                            color = theme.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = countLabel,
                            style = PianoFont.mono(11.sp, FontWeight.SemiBold),
                            color = theme.goldBright,
                        )
                        if (sizeLabel != "—") {
                            Text(
                                text = "·",
                                style = PianoFont.body(11.sp),
                                color = theme.textMuted,
                            )
                            Text(
                                text = sizeLabel,
                                style = PianoFont.mono(11.sp),
                                color = theme.textMuted,
                            )
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(38.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(theme.goldSoft.copy(alpha = 0.8f))
                            .border(0.85.dp, theme.borderGold.copy(alpha = 0.75f), RoundedCornerShape(10.dp))
                            .clickable {
                                onDismiss()
                                callbacks.onSetShowLibraryManager(true)
                            }
                            .padding(horizontal = 12.dp)
                            .testTag("settings.openLibrary"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.LibraryMusic,
                            contentDescription = null,
                            tint = theme.goldBright,
                            modifier = Modifier.size(16.dp),
                        )
                        Text(
                            text = strings.text("native.manageLibrary"),
                            style = PianoFont.body(12.5.sp, FontWeight.SemiBold),
                            color = theme.goldBright,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                        Icon(
                            imageVector = Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = theme.goldBright,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }

            // 6. Credits & Licenses (dynamic source attribution from active library metadata)
            SettingsCard(title = strings.text("ui.settingsDrawer.sectionCredits")) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = strings.text("ui.settingsDrawer.creditAppDesc"),
                        style = PianoFont.body(12.sp, FontWeight.Medium),
                        color = theme.textSecondary,
                    )
                    if (appVersionLabel.isNotBlank()) {
                        Text(
                            text = strings.text("ui.common.versionTitle", mapOf("version" to appVersionLabel)),
                            style = PianoFont.mono(10.5.sp),
                            color = theme.textMuted,
                        )
                    }
                }

                HorizontalDivider(color = theme.borderSubtle)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showCreditsExpanded = !showCreditsExpanded }
                        .padding(vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("ui.credits.thirdPartyTrigger"),
                        style = PianoFont.body(12.5.sp, FontWeight.SemiBold),
                        color = theme.goldBright,
                        modifier = Modifier.weight(1f),
                    )
                    Icon(
                        imageVector = if (showCreditsExpanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        contentDescription = null,
                        tint = theme.goldBright,
                    )
                }

                AnimatedVisibility(visible = showCreditsExpanded) {
                    Column(
                        modifier = Modifier.padding(top = 6.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = strings.text("ui.credits.audioSamplesHeading"),
                            style = PianoFont.body(11.sp, FontWeight.Bold),
                            color = theme.gold,
                        )
                        Text(
                            text = strings.text("ui.settingsDrawer.creditSalamanderDesc"),
                            style = PianoFont.body(11.5.sp),
                            color = theme.textSecondary,
                        )
                        Text(
                            text = strings.text("ui.settingsDrawer.creditSolfegeDesc"),
                            style = PianoFont.body(11.5.sp),
                            color = theme.textSecondary,
                        )
                        Text(
                            text = strings.text("ui.credits.modelsHeading"),
                            style = PianoFont.body(11.sp, FontWeight.Bold),
                            color = theme.gold,
                        )
                        Text(
                            text = strings.text("ui.settingsDrawer.creditHandsDesc"),
                            style = PianoFont.body(11.5.sp),
                            color = theme.textSecondary,
                        )

                        Text(
                            text = strings.text("native.scoreSourcesHeading"),
                            style = PianoFont.body(11.sp, FontWeight.Bold),
                            color = theme.gold,
                        )
                        if (sources.isEmpty()) {
                            Text(
                                text = strings.text("native.missingAttribution"),
                                style = PianoFont.body(11.5.sp),
                                color = theme.textMuted,
                            )
                        } else {
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                sources.sortedByDescending { it.songCount }.forEach { src ->
                                    Row(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(7.dp))
                                            .background(
                                                if (theme.isDark) Color.White.copy(alpha = 0.05f)
                                                else Color.Black.copy(alpha = 0.035f),
                                            )
                                            .border(0.7.dp, theme.borderHairline, RoundedCornerShape(7.dp))
                                            .padding(horizontal = 7.dp, vertical = 4.5.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    ) {
                                        Text(
                                            text = src.name,
                                            style = PianoFont.body(10.5.sp, FontWeight.Medium),
                                            color = theme.textPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = UiFormatters.formatSongCount(src.songCount, strings),
                                            style = PianoFont.mono(9.5.sp, FontWeight.SemiBold),
                                            color = theme.goldBright,
                                            modifier = Modifier
                                                .background(theme.goldSoft, RoundedCornerShape(4.dp))
                                                .padding(horizontal = 4.dp, vertical = 1.5.dp),
                                        )
                                        if (src.license.isNotBlank()) {
                                            Text(
                                                text = src.license,
                                                style = PianoFont.mono(9.sp),
                                                color = theme.textMuted,
                                                maxLines = 1,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsCard(
    title: String,
    content: @Composable () -> Unit,
) {
    val theme = LocalPianoTheme.current
    Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
        Text(
            text = title,
            style = PianoFont.body(11.5.sp, FontWeight.Bold),
            color = theme.gold,
            letterSpacing = 0.5.sp,
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .glassCard(theme = theme, cornerRadius = 15.dp)
                .padding(13.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            content()
        }
    }
}

@Composable
private fun SettingsToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    val theme = LocalPianoTheme.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = title,
                style = PianoFont.body(13.sp, FontWeight.SemiBold),
                color = theme.textPrimary,
            )
            Text(
                text = subtitle,
                style = PianoFont.body(11.sp),
                color = theme.textMuted,
                lineHeight = 15.sp,
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF141008),
                checkedTrackColor = Color(0xFFF5C85B),
                uncheckedThumbColor = theme.textMuted,
                uncheckedTrackColor = theme.surfaceHover,
            ),
        )
    }
}

@Composable
private fun SettingsSliderRow(
    title: String,
    valueText: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit,
) {
    val theme = LocalPianoTheme.current
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = title,
                style = PianoFont.body(13.sp, FontWeight.SemiBold),
                color = theme.textPrimary,
                modifier = Modifier.weight(1f),
            )
            Text(
                text = valueText,
                style = PianoFont.mono(11.5.sp, FontWeight.SemiBold),
                color = theme.goldBright,
            )
        }
        SlimConsoleSlider(
            value = value,
            range = range,
            onValueChange = onValueChange,
            trackColor = theme.borderHairline,
            activeTrackColor = theme.gold,
            thumbColor = theme.goldBright,
            modifier = Modifier.fillMaxWidth().height(28.dp),
        )
    }
}

@Composable
internal fun <T> SegmentedOptionRow(
    items: List<T>,
    selected: T?,
    labelOf: (T) -> String,
    onSelect: (T) -> Unit,
    tagPrefix: String,
) {
    val theme = LocalPianoTheme.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(if (theme.isDark) Color.Black.copy(alpha = 0.34f) else Color.Black.copy(alpha = 0.055f))
            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(10.dp))
            .horizontalScroll(rememberScrollState())
            .padding(3.dp),
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        items.forEach { item ->
            val isSelected = item == selected
            Box(
                modifier = Modifier
                    .widthIn(min = 64.dp)
                    .heightIn(min = 32.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(
                        if (isSelected) {
                            Brush.linearGradient(listOf(Color(0xFFF5C85B), Color(0xFFD4AF5A)))
                        } else {
                            Brush.linearGradient(listOf(Color.Transparent, Color.Transparent))
                        }
                    )
                    .clickable { onSelect(item) }
                    .padding(horizontal = 8.dp, vertical = 5.dp)
                    .testTag("$tagPrefix.${item.toString().lowercase()}"),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = labelOf(item),
                    style = PianoFont.body(11.5.sp, if (isSelected) FontWeight.Bold else FontWeight.Medium),
                    color = if (isSelected) Color(0xFF141008) else theme.textSecondary,
                    maxLines = 1,
                )
            }
        }
    }
}
