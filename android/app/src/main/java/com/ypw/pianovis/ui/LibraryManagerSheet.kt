package com.ypw.pianovis.ui

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.FileDownload
import androidx.compose.material.icons.rounded.FileUpload
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Restore
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCard

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun LibraryManagerSheet(
    libraryInfo: UiLibraryInfo?,
    totalCatalogCount: Int,
    categoryCounts: Map<UiSongCategory, Int>,
    importedEntries: List<UiSongSummary>,
    bannerMessage: String?,
    errorMessage: String?,
    isBusy: Boolean,
    showResetDialog: Boolean,
    callbacks: PianoVisUiCallbacks,
    onDismiss: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var selectedMode by remember { mutableStateOf(UiLibraryImportMode.AUTO) }
    var showGuide by remember { mutableStateOf(false) }

    val isExternal = libraryInfo?.isExternal == true
    val badgeColor = if (isExternal) theme.goldBright else theme.emerald
    val badgeText = if (isExternal) {
        strings.text("native.externalLibrary")
    } else {
        strings.text("native.builtInLibrary")
    }
    val dynamicSongCount = libraryInfo?.songCount ?: totalCatalogCount
    val effectiveCategories = if (!libraryInfo?.categoryCounts.isNullOrEmpty()) {
        libraryInfo!!.categoryCounts
    } else {
        categoryCounts
    }
    val nonZeroCategories = remember(effectiveCategories) {
        UiSongCategory.entries.filter { (effectiveCategories[it] ?: 0) > 0 }
    }
    val closeDesc = strings.text("ui.common.dismiss")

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
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = strings.text("native.scoreLibrary"),
                    style = PianoFont.display(18.sp, FontWeight.Bold),
                    color = theme.textPrimary,
                    modifier = Modifier.weight(1f),
                )
                if (isBusy) {
                    CircularProgressIndicator(
                        color = theme.goldBright,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(18.dp).padding(end = 4.dp),
                    )
                }
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(theme.surfaceHover)
                        .clickable(onClick = onDismiss)
                        .semantics { contentDescription = closeDesc }
                        .testTag("library.close"),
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

            errorMessage?.let {
                StatusBannerRow(message = it, isError = true, onDismiss = callbacks.onDismissError)
            }
            bannerMessage?.let {
                StatusBannerRow(message = it, isError = false, onDismiss = callbacks.onDismissBanner)
            }

            // 1. Current Library Status
            LibrarySectionCard(title = strings.text("native.currentLibrary")) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = badgeText,
                        style = PianoFont.body(11.sp, FontWeight.Bold),
                        color = badgeColor,
                        modifier = Modifier
                            .background(badgeColor.copy(alpha = 0.14f), CircleShape)
                            .border(0.8.dp, badgeColor.copy(alpha = 0.35f), CircleShape)
                            .padding(horizontal = 9.dp, vertical = 4.dp),
                    )
                    Spacer(modifier = Modifier.weight(1f))
                    if (!libraryInfo?.version.isNullOrBlank()) {
                        Text(
                            text = UiFormatters.formatDisplayVersion(libraryInfo!!.version),
                            style = PianoFont.mono(11.sp, FontWeight.SemiBold),
                            color = theme.textMuted,
                        )
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(
                        text = libraryInfo?.name?.ifBlank { strings.text("native.builtInLibrary") }
                            ?: strings.text("native.builtInLibrary"),
                        style = PianoFont.display(17.sp, FontWeight.Bold),
                        color = theme.textPrimary,
                    )
                    if (!libraryInfo?.builtAt.isNullOrBlank()) {
                        Text(
                            text = strings.text(
                                "native.libraryBuiltAt",
                                mapOf("p0" to UiFormatters.formatLibraryDate(libraryInfo!!.builtAt)),
                            ),
                            style = PianoFont.body(11.sp),
                            color = theme.textMuted,
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    LibraryStatTile(
                        label = strings.text("native.pieces"),
                        value = dynamicSongCount.toString(),
                        modifier = Modifier.weight(1f),
                    )
                    LibraryStatTile(
                        label = strings.text("native.librarySize"),
                        value = UiFormatters.formatFileSize(libraryInfo?.fileSizeBytes ?: 0L),
                        modifier = Modifier.weight(1f),
                    )
                    LibraryStatTile(
                        label = strings.text("native.librarySchema"),
                        value = "V${libraryInfo?.schemaVersion ?: 2}",
                        modifier = Modifier.weight(1f),
                    )
                }

                if (!libraryInfo?.packs.isNullOrEmpty()) {
                    HorizontalDivider(color = theme.borderSubtle)
                    Text(
                        text = strings.text(
                            "native.installedPacks",
                            mapOf("p0" to libraryInfo!!.packs.size.toString()),
                        ),
                        style = PianoFont.body(11.5.sp, FontWeight.SemiBold),
                        color = theme.textSecondary,
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        libraryInfo.packs.forEach { pack ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(
                                        if (theme.isDark) Color.White.copy(alpha = 0.035f)
                                        else Color.Black.copy(alpha = 0.025f),
                                    )
                                    .border(0.7.dp, theme.borderSubtle, RoundedCornerShape(10.dp))
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(
                                    text = pack.name,
                                    style = PianoFont.body(12.5.sp, FontWeight.SemiBold),
                                    color = theme.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = UiFormatters.formatSongCount(pack.songCount, strings),
                                    style = PianoFont.mono(10.5.sp, FontWeight.Bold),
                                    color = theme.goldBright,
                                    modifier = Modifier
                                        .background(theme.goldSoft, CircleShape)
                                        .padding(horizontal = 7.dp, vertical = 2.5.dp),
                                )
                            }
                        }
                    }
                }

                if (nonZeroCategories.isNotEmpty()) {
                    HorizontalDivider(color = theme.borderSubtle)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        nonZeroCategories.forEach { category ->
                            Row(
                                modifier = Modifier
                                    .background(theme.surfaceHover, CircleShape)
                                    .padding(horizontal = 9.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Text(
                                    text = UiFormatters.categoryBadge(category, strings),
                                    style = PianoFont.body(11.sp, FontWeight.Medium),
                                    color = theme.textPrimary,
                                )
                                Text(
                                    text = (effectiveCategories[category] ?: 0).toString(),
                                    style = PianoFont.mono(10.5.sp, FontWeight.Bold),
                                    color = theme.goldBright,
                                )
                            }
                        }
                    }
                }
            }

            // 2. Import / Export External Library (.pianodb / .sqlite / .db)
            LibrarySectionCard(title = strings.text("native.importLibrary")) {
                Text(
                    text = strings.text("native.importMode"),
                    style = PianoFont.body(12.sp, FontWeight.SemiBold),
                    color = theme.textSecondary,
                )
                SegmentedOptionRow(
                    items = UiLibraryImportMode.entries,
                    selected = selectedMode,
                    labelOf = {
                        when (it) {
                            UiLibraryImportMode.AUTO -> strings.text("native.autoImport")
                            UiLibraryImportMode.MERGE -> strings.text("native.mergeLibrary")
                            UiLibraryImportMode.REPLACE -> strings.text("native.replaceLibrary")
                        }
                    },
                    onSelect = { selectedMode = it },
                    tagPrefix = "library.mode",
                )
                val modeHint = when (selectedMode) {
                    UiLibraryImportMode.AUTO -> strings.text("native.autoImportHint")
                    UiLibraryImportMode.MERGE -> strings.text("native.mergeLibraryHint")
                    UiLibraryImportMode.REPLACE -> strings.text("native.replaceLibraryHint")
                }
                Text(
                    text = modeHint,
                    style = PianoFont.body(11.sp),
                    color = theme.textMuted,
                    lineHeight = 15.sp,
                )

                // Import button
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(Brush.linearGradient(listOf(Color(0xFFF5C85B), Color(0xFFD4AF5A))))
                        .clickable(enabled = !isBusy) { callbacks.onImportLibraryFile(selectedMode) }
                        .testTag("library.importFile"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.FileUpload,
                        contentDescription = null,
                        tint = Color(0xFF141008),
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = strings.text("native.chooseLibrary"),
                        style = PianoFont.body(12.5.sp, FontWeight.Bold),
                        color = Color(0xFF141008),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }

                // Export button
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(40.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(theme.goldSoft)
                        .border(0.9.dp, theme.borderGold, RoundedCornerShape(11.dp))
                        .clickable(enabled = !isBusy, onClick = callbacks.onExportLibraryFile)
                        .testTag("library.exportFile"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.FileDownload,
                        contentDescription = null,
                        tint = theme.goldBright,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = strings.text("native.exportLibrary"),
                        style = PianoFont.body(12.5.sp, FontWeight.SemiBold),
                        color = theme.goldBright,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            // 3. Offline Format & Guide (collapsible)
            LibrarySectionCard(title = strings.text("native.importGuide")) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showGuide = !showGuide },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("native.supportedFormats"),
                        style = PianoFont.body(12.sp, FontWeight.SemiBold),
                        color = theme.goldBright,
                        modifier = Modifier.weight(1f),
                    )
                    Icon(
                        imageVector = if (showGuide) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        contentDescription = null,
                        tint = theme.goldBright,
                    )
                }
                AnimatedVisibility(visible = showGuide) {
                    Column(
                        modifier = Modifier.padding(top = 4.dp),
                        verticalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        Text(
                            text = strings.text("native.pianodbFormatGuide"),
                            style = PianoFont.body(11.5.sp),
                            color = theme.textSecondary,
                            lineHeight = 16.sp,
                        )
                        Text(
                            text = strings.text("native.midiFormatGuide"),
                            style = PianoFont.body(11.5.sp),
                            color = theme.textSecondary,
                            lineHeight = 16.sp,
                        )
                        HorizontalDivider(color = theme.borderSubtle)
                        Text(
                            text = strings.text("native.threeImportWays"),
                            style = PianoFont.body(10.5.sp, FontWeight.Bold),
                            color = theme.gold,
                            letterSpacing = 0.4.sp,
                        )
                        Text(
                            text = strings.text("native.importWayOpen"),
                            style = PianoFont.body(11.sp),
                            color = theme.textSecondary,
                            lineHeight = 15.sp,
                        )
                        Text(
                            text = strings.text("native.importWayPicker"),
                            style = PianoFont.body(11.sp),
                            color = theme.textSecondary,
                            lineHeight = 15.sp,
                        )
                        HorizontalDivider(color = theme.borderSubtle)
                        Text(
                            text = strings.text("native.importSafety"),
                            style = PianoFont.body(10.5.sp, FontWeight.Bold),
                            color = theme.gold,
                            letterSpacing = 0.4.sp,
                        )
                        Text(
                            text = strings.text("native.resetLibraryGuide"),
                            style = PianoFont.body(11.sp),
                            color = theme.textMuted,
                            lineHeight = 15.sp,
                        )
                    }
                }
            }

            // 4. Local Single MIDI Import + List
            LibrarySectionCard(title = strings.text("native.importSingleMIDI")) {
                Text(
                    text = strings.text("native.importMIDILocalHint"),
                    style = PianoFont.body(11.5.sp),
                    color = theme.textMuted,
                    lineHeight = 16.sp,
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(40.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(theme.surfaceHover)
                        .border(0.8.dp, theme.borderHairline, RoundedCornerShape(11.dp))
                        .clickable(enabled = !isBusy, onClick = callbacks.onImportMidiFile)
                        .testTag("library.importMidi"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.MusicNote,
                        contentDescription = null,
                        tint = theme.goldBright,
                        modifier = Modifier.size(17.dp),
                    )
                    Text(
                        text = strings.text("native.chooseMIDI"),
                        style = PianoFont.body(12.5.sp, FontWeight.SemiBold),
                        color = theme.textPrimary,
                    )
                }

                if (importedEntries.isNotEmpty()) {
                    HorizontalDivider(color = theme.borderSubtle)
                    importedEntries.forEach { entry ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.MusicNote,
                                contentDescription = null,
                                tint = theme.gold,
                                modifier = Modifier.size(16.dp),
                            )
                            Text(
                                text = entry.title,
                                style = PianoFont.body(12.5.sp, FontWeight.Medium),
                                color = theme.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .clickable { callbacks.onDeleteImportedSong(entry.id) }
                                    .semantics { contentDescription = strings.text("native.deleteImportedMIDI") }
                                    .testTag("library.deleteMidi.${entry.id}"),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.DeleteOutline,
                                    contentDescription = null,
                                    tint = theme.rose,
                                    modifier = Modifier.size(17.dp),
                                )
                            }
                        }
                    }
                }
            }

            // 5. Reset to Built-in Library (only when external library is active)
            if (isExternal) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(theme.rose.copy(alpha = 0.12f))
                        .border(0.9.dp, theme.rose.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                        .clickable { callbacks.onSetShowResetLibraryDialog(true) }
                        .testTag("library.resetBuiltIn"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Restore,
                        contentDescription = null,
                        tint = theme.rose,
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = strings.text("native.resetLibrary"),
                        style = PianoFont.body(13.sp, FontWeight.Bold),
                        color = theme.rose,
                    )
                }
            }
        }
    }

    if (showResetDialog) {
        AlertDialog(
            onDismissRequest = { callbacks.onSetShowResetLibraryDialog(false) },
            containerColor = theme.backgroundElevated,
            titleContentColor = theme.textPrimary,
            textContentColor = theme.textSecondary,
            title = { Text(strings.text("native.resetLibraryQuestion")) },
            text = { Text(strings.text("native.resetLibraryExplanation")) },
            confirmButton = {
                TextButton(
                    onClick = {
                        callbacks.onSetShowResetLibraryDialog(false)
                        callbacks.onResetToBuiltInLibrary()
                    },
                ) {
                    Text(strings.text("native.resetLibrary"), color = theme.rose, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { callbacks.onSetShowResetLibraryDialog(false) }) {
                    Text(strings.text("native.cancel"), color = theme.textSecondary)
                }
            },
        )
    }
}

@Composable
private fun LibrarySectionCard(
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
private fun LibraryStatTile(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(theme.surfaceHover)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(
            text = label,
            style = PianoFont.body(10.sp, FontWeight.Medium),
            color = theme.textMuted,
            maxLines = 1,
        )
        Text(
            text = value,
            style = PianoFont.mono(13.sp, FontWeight.Bold),
            color = theme.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
