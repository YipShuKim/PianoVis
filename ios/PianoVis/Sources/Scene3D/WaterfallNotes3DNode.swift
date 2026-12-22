import Foundation
import SceneKit
import UIKit
import simd

/// Pre-allocated, zero-churn 3D waterfall cascade aligned 1:1 with the 88 piano keys.
/// Renders chamfered glass ribbon note bars with custom Metal lighting (`bodyShade`,
/// `leadGlow`, Fresnel rim, and horizon dissolve), glowing leading-edge `tip` strips,
/// scrolling measure/beat grid lines, luminous strike rail with additive impact `spark`
/// blooms, chord-symbol & single-note pill badges, and full dark/light theme sync.
final class WaterfallNotes3DNode: SCNNode {
    static let runwayLength: Float = 13.5
    static let runwayTiltX: Float = 0.14
    static let baseSpeedUnit: Float = 1.18

    private static let barPoolSize: Int = 180
    private static let badgePoolSize: Int = 64
    private static let measureLinePoolSize: Int = 24
    private static let beatLinePoolSize: Int = 64
    private static let sparkPoolSize: Int = 32
    private static let chordBadgeHeight: Float = 0.33
    private static let minChordHeight: Float = 0.21

    // Linear-space hand colors matching PianoKeyboard3D.ts (COLOR_RH / COLOR_LH)
    private static let rhBaseLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.961, 0.620, 0.043))   // #f59e0b
    private static let rhBrightLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.988, 0.827, 0.302)) // #fcd34d
    private static let lhBaseLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.220, 0.741, 0.973))   // #38bdf8
    private static let lhBrightLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.490, 0.827, 0.988)) // #7dd3fc
    private static let darkHorizonLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.035, 0.047, 0.078))  // #090c14
    private static let lightHorizonLin = PianoStageMetrics.srgbToLinear(SIMD3<Float>(0.886, 0.906, 0.941)) // #e2e7f0

    private static let barFragmentModifier = """
    #pragma arguments
    float4 pvBarParams;
    float4 pvAlphaParams;
    float3 pvBaseCol;
    float3 pvBrightCol;
    float3 pvHorizonCol;
    #pragma transparent
    #pragma body
    float pvHeightFrac = clamp(_surface.diffuseTexcoord.x, 0.0, 1.0);
    float pvZFrac = clamp(_surface.diffuseTexcoord.y, 0.0, 1.0);
    float pvDist = max(0.0, pvBarParams.x + pvZFrac * pvBarParams.y);
    float pvHorizonFade = clamp((13.5 - pvDist) / 2.2, 0.0, 1.0);
    float pvVel = pvBarParams.z;
    float pvIsActive = pvBarParams.w;

    float3 pvDiffuseCol = mix(pvBaseCol, pvBrightCol, mix(0.12 + pvVel * 0.30, 0.62, pvIsActive));
    float3 pvEmisCol = mix(pvBaseCol, pvBrightCol, pvIsActive);
    float pvEmisInt = mix(0.25 + pvVel * 0.45, 0.95 + pvVel * 0.55, pvIsActive);

    float3 pvN = normalize(_surface.normal);
    float3 pvViewDir = normalize(_surface.view);

    float3 pvKeyDir = normalize((scn_frame.viewTransform * float4(0.24077, 0.90289, 0.36116, 0.0)).xyz);
    float3 pvRimDir = normalize((scn_frame.viewTransform * float4(-0.68204, 0.44132, -0.58174, 0.0)).xyz);

    float pvKeyDiff = max(dot(pvN, pvKeyDir), 0.0);
    float pvRimDiff = max(dot(pvN, pvRimDir), 0.0);

    float3 pvHalfKey = normalize(pvKeyDir + pvViewDir);
    float pvNh = max(dot(pvN, pvHalfKey), 0.0001);
    float pvNh2 = pvNh * pvNh;
    float pvNh4 = pvNh2 * pvNh2;
    float pvNh7 = pvNh4 * pvNh2 * pvNh;
    float pvNh14 = pvNh7 * pvNh7;
    float pvSpec = (pvNh14 * pvNh14) * 0.58;

    float pvNv = max(1.0 - max(dot(pvN, pvViewDir), 0.0), 0.0001);
    float pvFresnel = pvNv * pvNv * sqrt(pvNv);

    float pvBodyShade = 0.72 + pvHeightFrac * 0.28;
    float pvLeadGlow = smoothstep(-0.22, 0.0, -pvZFrac) * mix(0.18, 0.42, pvIsActive);

    float3 pvLit = pvDiffuseCol * pvBodyShade * (0.36 + pvKeyDiff * 0.78 + pvRimDiff * 0.24);
    pvLit += pvEmisCol * (pvEmisInt * 0.58 + pvLeadGlow);
    pvLit += mix(pvBrightCol, float3(1.0), 0.55) * (pvSpec + pvFresnel * 0.22);

    float pvBaseAlpha = pvAlphaParams.x;
    float pvVisAlpha = pvAlphaParams.y;
    float pvExposure = pvAlphaParams.z;

    float3 pvC = max(pvLit, float3(0.0)) * (pvExposure / 0.6);
    float3 pvV = float3(
        dot(float3(0.59719, 0.35458, 0.04823), pvC),
        dot(float3(0.07600, 0.90834, 0.01566), pvC),
        dot(float3(0.02840, 0.13383, 0.83777), pvC)
    );
    float3 pvA = pvV * (pvV + 0.0245786) - 0.000090537;
    float3 pvB = pvV * (0.983729 * pvV + 0.4329510) + 0.238081;
    float3 pvR = pvA / pvB;
    float3 pvMapped = clamp(float3(
        dot(float3( 1.60475, -0.53108, -0.07367), pvR),
        dot(float3(-0.10208,  1.10813, -0.00605), pvR),
        dot(float3(-0.00327, -0.07276,  1.07602), pvR)
    ), 0.0, 1.0);

    float3 pvDissolved = mix(pvHorizonCol, pvMapped, pvBaseAlpha * pvHorizonFade);
    _output.color = float4(pvDissolved * pvVisAlpha, pvVisAlpha);
    """

    private let runwayNode = SCNNode()

    private let backdropMaterial = SCNMaterial()
    private let darkBackdropImage: UIImage
    private let lightBackdropImage: UIImage
    private let measureMaterial = SCNMaterial()
    private let beatMaterial = SCNMaterial()
    private let strikeRailMaterial = SCNMaterial()
    private let strikeHaloMaterial = SCNMaterial()
    private let sparkImage: UIImage
    private let tipImage: UIImage
    private let whitePixelImage: UIImage

    // Pre-allocated node & material pools
    private var barNodes: [SCNNode] = []
    private var barMaterials: [SCNMaterial] = []
    private var barHandAssigned: [Int] = [] // -1 unset, 0 left, 1 right
    private var barLastAlphaParams: [SIMD3<Float>] = []

    private var tipNodes: [SCNNode] = []
    private var tipMaterials: [SCNMaterial] = []
    private var tipHandAssigned: [Int] = []
    private var tipLastOpacity: [Float] = []

    private var badgeNodes: [SCNNode] = []
    private var badgeMaterials: [SCNMaterial] = []
    private var badgeAssignedKeys: [String] = []
    private var badgeLastOpacity: [Float] = []

    private var measureLineNodes: [SCNNode] = []
    private var measureLastOpacity: [Float] = []
    private var beatLineNodes: [SCNNode] = []
    private var beatLastOpacity: [Float] = []

    private var sparkNodes: [SCNNode] = []
    private var sparkMaterials: [SCNMaterial] = []
    private var sparkHandAssigned: [Int] = []
    private var sparkLastOpacity: [Float] = []

    private static let rhSparkColor = UIColor(red: 0.988, green: 0.827, blue: 0.302, alpha: 1.0)
    private static let lhSparkColor = UIColor(red: 0.490, green: 0.827, blue: 0.988, alpha: 1.0)
    private static let leftFingerKeys: [String] = ["L|1", "L|2", "L|3", "L|4", "L|5"]
    private static let rightFingerKeys: [String] = ["R|1", "R|2", "R|3", "R|4", "R|5"]

    private var lastRailPulse: Float = -1
    private var lastHaloAlpha: Float = -1
    private(set) var isAnimatingFade: Bool = false

    // Dynamic pill badge texture cache keyed by "L|text" / "R|text"
    private var badgeTextureCache: [String: (image: UIImage, aspect: Float)] = [:]
    private let maxCachedBadges: Int = 280

    // Chord symbol lookup cache (recomputed once per song / hand-mode change)
    private var lastChordSongId: String = ""
    private var lastChordHandBoth: Bool?
    private var chordLookup: ChordSymbolLookup = .empty
    private var activeChordsByNoteId: [String: ChordSymbolGroup] = [:]
    private var chordGapsByNoteId: [String: Double] = [:]

    private var pulsePhase: Float = 0
    private var currentOpacity: Float = 1.0
    private var isDarkTheme: Bool = true
    private var horizonColorVector = SCNVector3(darkHorizonLin.x, darkHorizonLin.y, darkHorizonLin.z)

    override init() {
        self.sparkImage = Self.createSparkImage()
        self.tipImage = Self.createTipImage()
        self.whitePixelImage = Self.createWhitePixelImage()
        self.darkBackdropImage = Self.createBackdropImage(isDark: true)
        self.lightBackdropImage = Self.createBackdropImage(isDark: false)
        super.init()
        name = "WaterfallNotes3D"

        runwayNode.name = "WaterfallRunway"
        runwayNode.simdPosition = SIMD3<Float>(0, 0.43, PianoStageMetrics.keyBackZ - 0.03)
        runwayNode.eulerAngles = SCNVector3(Self.runwayTiltX, 0, 0)
        addChildNode(runwayNode)

        buildBackdrop()
        buildStrikeLine()
        buildBarAndTipPools()
        buildBadgePool()
        buildGridLinePools()
        buildSparkPool()
        setTheme(isDark: true)
        prewarmFingerBadges()
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    // MARK: - Theme Sync

    func setTheme(isDark: Bool) {
        isDarkTheme = isDark
        backdropMaterial.diffuse.contents = isDark ? darkBackdropImage : lightBackdropImage

        let horizonLin = isDark ? Self.darkHorizonLin : Self.lightHorizonLin
        horizonColorVector = SCNVector3(horizonLin.x, horizonLin.y, horizonLin.z)
        let horizonValue = NSValue(scnVector3: horizonColorVector)
        for mat in barMaterials {
            mat.setValue(horizonValue, forKey: "pvHorizonCol")
        }

        if isDark {
            measureMaterial.diffuse.contents = UIColor(red: 0.996, green: 0.953, blue: 0.780, alpha: 1.0) // #fef3c7
            beatMaterial.diffuse.contents = UIColor(red: 0.580, green: 0.639, blue: 0.722, alpha: 1.0)    // #94a3b8
            strikeRailMaterial.diffuse.contents = UIColor(red: 0.992, green: 0.902, blue: 0.541, alpha: 1.0) // #fde68a
            strikeRailMaterial.blendMode = .add
            strikeHaloMaterial.blendMode = .add
        } else {
            measureMaterial.diffuse.contents = UIColor(red: 0.580, green: 0.639, blue: 0.722, alpha: 1.0) // #94a3b8
            beatMaterial.diffuse.contents = UIColor(red: 0.796, green: 0.835, blue: 0.882, alpha: 1.0)    // #cbd5e1
            strikeRailMaterial.diffuse.contents = UIColor(red: 0.851, green: 0.467, blue: 0.024, alpha: 1.0) // #d97706
            strikeRailMaterial.blendMode = .alpha
            strikeHaloMaterial.blendMode = .alpha
        }

        let tipBlend: SCNBlendMode = isDark ? .add : .alpha
        for mat in tipMaterials {
            mat.blendMode = tipBlend
        }
        for mat in sparkMaterials {
            mat.blendMode = tipBlend
        }
    }

    private func prewarmFingerBadges() {
        for finger in 1...5 {
            let label = "\(finger)"
            _ = badgeTexture(for: "L|\(label)", hand: .left, text: label)
            _ = badgeTexture(for: "R|\(label)", hand: .right, text: label)
        }
    }

    // MARK: - Frame Update (Zero Allocations on Steady-State Playback)

    func update(
        dt: Float,
        currentBeat: Double,
        isPlaying: Bool,
        song: SongDefinition,
        notes: [NoteEvent],
        activeNotes: [NoteEvent],
        settings: VisualizerSettings
    ) {
        let targetVisible = settings.mode == .waterfall
        let targetOpacity: Float = targetVisible ? 1.0 : 0.0
        let fadeRate = 1.0 - exp(-dt / 0.14)
        currentOpacity += (targetOpacity - currentOpacity) * fadeRate
        if abs(targetOpacity - currentOpacity) <= 0.002 {
            currentOpacity = targetOpacity
        }
        isAnimatingFade = abs(targetOpacity - currentOpacity) > 0.002
        if currentOpacity < 0.015 && !targetVisible {
            isHidden = true
            isAnimatingFade = false
            return
        }
        isHidden = false
        opacity = CGFloat(currentOpacity)

        if isPlaying {
            pulsePhase += dt * 7.5
        }

        // Rebuild chord lookup only on song or hand-mode context change
        let isBothHands = settings.handMode == .both
        if song.id != lastChordSongId {
            lastChordSongId = song.id
            lastChordHandBoth = nil
            chordLookup = ChordSymbolDetector.buildLookup(
                notes: notes,
                keySignature: song.meta.keySignature,
                pedalEvents: song.pedalEvents
            )
        }
        if lastChordHandBoth != isBothHands {
            lastChordHandBoth = isBothHands
            syncActiveChords(notes: notes, isBothHands: isBothHands)
        }

        let speedScale = max(0.4, min(3.0, Float(settings.waterfallSpeed)))
        let speedUnit = Self.baseSpeedUnit * speedScale
        let maxLookaheadBeats = Double(Self.runwayLength / speedUnit)
        let lookaheadEnd = currentBeat + maxLookaheadBeats

        // 1. Dynamic strike rail pulse (halo boosted slightly on dark stage to match bloom removal)
        let activeCount = Float(min(10, activeNotes.count))
        let railBase: Float = isDarkTheme ? 0.74 : 0.82
        let railPulse = min(1.0, railBase + 0.06 * sin(pulsePhase * 0.5) + min(0.20, activeCount * 0.03))
        if abs(railPulse - lastRailPulse) > 0.006 {
            lastRailPulse = railPulse
            strikeRailMaterial.transparency = CGFloat(railPulse)
        }
        let haloAlpha = min(0.54, (isDarkTheme ? 0.28 : 0.22) + activeCount * 0.036)
        if abs(haloAlpha - lastHaloAlpha) > 0.006 {
            lastHaloAlpha = haloAlpha
            strikeHaloMaterial.transparency = CGFloat(haloAlpha)
        }

        // 2. Update scrolling measure & beat horizontal guide lines
        updateGridLines(currentBeat: currentBeat, speedUnit: speedUnit, songMeta: song.meta)

        // 3. O(log N) binary search for first potentially visible note
        let lookbehindBeats = 12.0
        let firstIdx = firstIndexWhereStartAtLeast(notes: notes, targetBeat: currentBeat - lookbehindBeats)

        var usedBars = 0
        var usedTips = 0
        var usedBadges = 0
        let showBadges = settings.noteBadgeMode != .none
        let preferFlats = song.meta.keySignature.sharps < 0
        let movableRoot = settings.solfegeSystem == .movable
            ? PianoStageMetrics.movableRootPc(for: song.meta.keySignature)
            : 0

        let count = notes.count
        var idx = firstIdx
        while idx < count && usedBars < Self.barPoolSize {
            let note = notes[idx]
            idx += 1

            let startBeat = note.startBeat
            if startBeat > lookaheadEnd {
                break
            }
            let endBeat = startBeat + max(0.05, note.durationBeats)
            if endBeat <= currentBeat {
                continue
            }
            if settings.handMode == .left && note.hand != .left { continue }
            if settings.handMode == .right && note.hand != .right { continue }
            guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi else { continue }

            let spec = PianoStageMetrics.keySpec(for: note.midi)
            let isActive = startBeat <= currentBeat && endBeat > currentBeat
            let vel = settings.showDynamics ? PianoStageMetrics.normalizeVelocity(note.velocity) : 0.72

            let visibleStartBeat = max(currentBeat, startBeat)
            let visibleEndBeat = min(lookaheadEnd, endBeat)
            let distFromStrike = Float((visibleStartBeat - currentBeat) * Double(speedUnit))
            if distFromStrike >= Self.runwayLength {
                continue
            }
            let rawLength = Float((visibleEndBeat - visibleStartBeat) * Double(speedUnit))
            let gap: Float = endBeat <= lookaheadEnd ? min(0.06, rawLength * 0.16) : 0.0
            let barLength = max(0.06, rawLength - gap)
            let barWidth = spec.width * (spec.isBlack ? 0.88 : 0.86)
            let barHeight = (spec.isBlack ? 0.11 : 0.095) + (settings.showDynamics ? vel * 0.048 : 0.025)
            let baseY: Float = spec.isBlack ? 0.05 : 0.015

            let horizonFade = distFromStrike > (Self.runwayLength - 2.2)
                ? max(0.0, (Self.runwayLength - distFromStrike) / 2.2)
                : 1.0
            let baseAlpha: Float = isActive ? 0.96 : (0.72 + vel * 0.22)

            // Position & shade chamfered glass ribbon bar (geometry spans Z in [-1, 0], strike at Z = 0)
            let barNode = barNodes[usedBars]
            barNode.isHidden = false
            barNode.simdPosition = SIMD3<Float>(spec.x, baseY, -distFromStrike)
            barNode.simdScale = SIMD3<Float>(barWidth, barHeight, barLength)

            let mat = barMaterials[usedBars]
            let handTag = note.hand == .right ? 1 : 0
            if barHandAssigned[usedBars] != handTag {
                let baseLin = handTag == 1 ? Self.rhBaseLin : Self.lhBaseLin
                let brightLin = handTag == 1 ? Self.rhBrightLin : Self.lhBrightLin
                mat.setValue(NSValue(scnVector3: SCNVector3(baseLin.x, baseLin.y, baseLin.z)), forKey: "pvBaseCol")
                mat.setValue(NSValue(scnVector3: SCNVector3(brightLin.x, brightLin.y, brightLin.z)), forKey: "pvBrightCol")
                barHandAssigned[usedBars] = handTag
            }
            mat.setValue(
                NSValue(scnVector4: SCNVector4(distFromStrike, barLength, vel, isActive ? 1.0 : 0.0)),
                forKey: "pvBarParams"
            )
            let barExposure: Float = isDarkTheme ? 1.15 : 1.08
            let alphaVec = SIMD3<Float>(baseAlpha, currentOpacity, barExposure)
            let prevAlpha = barLastAlphaParams[usedBars]
            if abs(alphaVec.x - prevAlpha.x) > 0.004
                || abs(alphaVec.y - prevAlpha.y) > 0.004
                || abs(alphaVec.z - prevAlpha.z) > 0.004
            {
                barLastAlphaParams[usedBars] = alphaVec
                mat.setValue(
                    NSValue(scnVector4: SCNVector4(baseAlpha, currentOpacity, barExposure, 0.0)),
                    forKey: "pvAlphaParams"
                )
            }

            // Independent glowing leading-edge tip strip (culled beyond horizonFade <= 0.22)
            if horizonFade > 0.22 && usedTips < Self.barPoolSize {
                let tipOpacity = (isActive ? 0.98 : (0.45 + vel * 0.25)) * horizonFade
                if tipOpacity > 0.025 {
                    let tipLength = min(0.11, barLength * 0.92)
                    let tipCenterZ = -distFromStrike - min(0.06, barLength * 0.5)
                    let tipNode = tipNodes[usedTips]
                    tipNode.isHidden = false
                    tipNode.simdPosition = SIMD3<Float>(spec.x, baseY + barHeight + 0.008, tipCenterZ)
                    tipNode.simdScale = SIMD3<Float>(barWidth * 0.827, tipLength, 1.0)
                    let tipMat = tipMaterials[usedTips]
                    if tipHandAssigned[usedTips] != handTag {
                        tipMat.multiply.contents = handTag == 1 ? Self.rhSparkColor : Self.lhSparkColor
                        tipHandAssigned[usedTips] = handTag
                    }
                    if abs(tipOpacity - tipLastOpacity[usedTips]) > 0.006 {
                        tipLastOpacity[usedTips] = tipOpacity
                        tipMat.transparency = CGFloat(tipOpacity)
                    }
                    usedTips += 1
                }
            }

            // Crisp pill badges: chord capsules (in pitch/solfege/jianpu) or single-note pills
            if showBadges && usedBadges < Self.badgePoolSize {
                let chord = settings.noteBadgeMode == .finger ? nil : activeChordsByNoteId[note.id]
                let badgeText: String
                let cacheKey: String
                if let chordGroup = chord {
                    if note.id == chordGroup.anchorId {
                        badgeText = chordGroup.symbol
                        cacheKey = (note.hand == .right ? "R|" : "L|") + badgeText
                    } else {
                        badgeText = ""
                        cacheKey = ""
                    }
                } else if settings.noteBadgeMode == .finger {
                    let fingerIdx = max(0, min(4, note.finger - 1))
                    cacheKey = note.hand == .right ? Self.rightFingerKeys[fingerIdx] : Self.leftFingerKeys[fingerIdx]
                    badgeText = String(fingerIdx + 1)
                } else {
                    badgeText = formatBadgeText(
                        note: note,
                        mode: settings.noteBadgeMode,
                        preferFlats: preferFlats,
                        rootPc: movableRoot
                    )
                    cacheKey = badgeText.isEmpty ? "" : ((note.hand == .right ? "R|" : "L|") + badgeText)
                }

                if !badgeText.isEmpty {
                    let pinActiveOnWaterfall = isActive && !settings.showHands && chord == nil
                    if distFromStrike < Self.runwayLength - 1.5
                        && horizonFade > 0.35
                        && (pinActiveOnWaterfall || distFromStrike >= 0.08) {
                        let badgeEntry = badgeTexture(for: cacheKey, hand: note.hand, text: badgeText)
                        let badgeH: Float
                        if chord != nil {
                            let gapBeats = chordGapsByNoteId[note.id] ?? Double.infinity
                            let maxByGap = gapBeats.isFinite ? Float(gapBeats) * speedUnit * 0.75 : Self.chordBadgeHeight
                            badgeH = max(Self.minChordHeight, min(Self.chordBadgeHeight, maxByGap)) * 0.91
                        } else {
                            badgeH = (pinActiveOnWaterfall ? 0.195 : 0.165) * 0.91
                        }
                        let badgeAlpha = pinActiveOnWaterfall ? 0.96 : (horizonFade * 0.94)
                        if badgeAlpha > 0.02 {
                            let badgeNode = badgeNodes[usedBadges]
                            badgeNode.isHidden = false
                            badgeNode.simdScale = SIMD3<Float>(badgeH * badgeEntry.aspect, badgeH, 1.0)
                            badgeNode.simdPosition = SIMD3<Float>(
                                chord?.centerX ?? spec.x,
                                baseY + barHeight + (pinActiveOnWaterfall ? 0.14 : 0.115),
                                pinActiveOnWaterfall ? -0.18 : -(distFromStrike + 0.16)
                            )
                            if abs(badgeAlpha - badgeLastOpacity[usedBadges]) > 0.006 {
                                badgeLastOpacity[usedBadges] = badgeAlpha
                                badgeNode.opacity = CGFloat(badgeAlpha)
                            }
                            if badgeAssignedKeys[usedBadges] != cacheKey {
                                badgeMaterials[usedBadges].diffuse.contents = badgeEntry.image
                                badgeAssignedKeys[usedBadges] = cacheKey
                            }
                            usedBadges += 1
                        }
                    }
                }
            }

            usedBars += 1
        }

        while usedBars < Self.barPoolSize {
            if !barNodes[usedBars].isHidden {
                barNodes[usedBars].isHidden = true
            }
            usedBars += 1
        }
        while usedTips < Self.barPoolSize {
            if !tipNodes[usedTips].isHidden {
                tipNodes[usedTips].isHidden = true
            }
            usedTips += 1
        }
        while usedBadges < Self.badgePoolSize {
            if !badgeNodes[usedBadges].isHidden {
                badgeNodes[usedBadges].isHidden = true
            }
            usedBadges += 1
        }

        // 4. Update luminous additive impact sparks at the exact strike rail (z = 0.02)
        var usedSparks = 0
        for note in activeNotes {
            guard usedSparks < Self.sparkPoolSize else { break }
            if settings.handMode == .left && note.hand != .left { continue }
            if settings.handMode == .right && note.hand != .right { continue }
            guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi else { continue }

            let spec = PianoStageMetrics.keySpec(for: note.midi)
            let vel = settings.showDynamics ? PianoStageMetrics.normalizeVelocity(note.velocity) : 0.72
            let baseY: Float = spec.isBlack ? 0.05 : 0.015
            let pulse = 0.88 + sin(pulsePhase + Float(note.midi)) * 0.12
            let size = (0.42 + vel * 0.44) * pulse

            let sparkNode = sparkNodes[usedSparks]
            sparkNode.isHidden = false
            sparkNode.simdPosition = SIMD3<Float>(spec.x, baseY + 0.08, 0.02)
            sparkNode.simdScale = SIMD3<Float>(size, size * 0.72, 1.0)

            let mat = sparkMaterials[usedSparks]
            let sparkHandTag = note.hand == .right ? 1 : 0
            if sparkHandAssigned[usedSparks] != sparkHandTag {
                sparkHandAssigned[usedSparks] = sparkHandTag
                mat.multiply.contents = sparkHandTag == 1 ? Self.rhSparkColor : Self.lhSparkColor
            }
            let sparkAlpha = 0.52 + vel * 0.42
            if abs(sparkAlpha - sparkLastOpacity[usedSparks]) > 0.006 {
                sparkLastOpacity[usedSparks] = sparkAlpha
                mat.transparency = CGFloat(sparkAlpha)
            }
            usedSparks += 1
        }
        while usedSparks < Self.sparkPoolSize {
            if !sparkNodes[usedSparks].isHidden {
                sparkNodes[usedSparks].isHidden = true
            }
            usedSparks += 1
        }
    }

    // MARK: - Chord Sync

    private func syncActiveChords(notes: [NoteEvent], isBothHands: Bool) {
        activeChordsByNoteId = isBothHands ? chordLookup.byNoteId : chordLookup.singleHandByNoteId
        var gaps: [String: Double] = [:]
        var prevLeft: ChordSymbolGroup?
        var prevRight: ChordSymbolGroup?
        let overlapWidth: Float = Self.chordBadgeHeight * (360.0 / 128.0)

        for note in notes {
            guard let chord = activeChordsByNoteId[note.id], chord.anchorId == note.id else { continue }
            let prior = note.hand == .left ? prevLeft : prevRight
            if let priorChord = prior, abs(chord.centerX - priorChord.centerX) < overlapWidth {
                let delta = max(0.05, chord.startBeat - priorChord.startBeat)
                gaps[note.id] = delta
                let priorExisting = gaps[priorChord.anchorId] ?? Double.infinity
                gaps[priorChord.anchorId] = min(priorExisting, delta)
            }
            if note.hand == .left {
                prevLeft = chord
            } else {
                prevRight = chord
            }
        }
        chordGapsByNoteId = gaps
    }

    // MARK: - Grid Lines

    private func updateGridLines(currentBeat: Double, speedUnit: Float, songMeta: SongCatalogEntry) {
        let beatsPerMeasure = max(
            1.0,
            Double(songMeta.timeSignature.numerator) * (4.0 / Double(max(1, songMeta.timeSignature.denominator)))
        )
        let pickup = max(0.0, songMeta.pickupBeats ?? 0.0)
        let beatStep = songMeta.timeSignature.denominator == 8 ? 0.5 : 1.0
        let maxLookahead = Double(Self.runwayLength / speedUnit)
        let endBeat = min(songMeta.totalBeats + 1.0, currentBeat + maxLookahead)

        let measureAlphaBase: Float = isDarkTheme ? 0.28 : 0.58
        let beatAlphaBase: Float = isDarkTheme ? 0.12 : 0.65

        var usedBeats = 0
        let firstStep = Int(ceil((currentBeat - pickup) / beatStep))
        for step in firstStep..<(firstStep + Self.beatLinePoolSize) {
            let sBeat = pickup + Double(step) * beatStep
            if sBeat < currentBeat - 0.01 { continue }
            if sBeat > endBeat { break }
            let rel = sBeat - pickup
            if rel >= 0 && abs(rel - (rel / beatsPerMeasure).rounded() * beatsPerMeasure) < 0.01 {
                continue
            }
            let dist = Float((sBeat - currentBeat) * Double(speedUnit))
            if dist <= Self.runwayLength && usedBeats < Self.beatLinePoolSize {
                let fade = min(1.0, max(0.0, (Self.runwayLength - dist) / 2.2))
                let lineAlpha = beatAlphaBase * fade
                let line = beatLineNodes[usedBeats]
                line.isHidden = false
                line.simdPosition = SIMD3<Float>(0, 0.002, -dist)
                if abs(lineAlpha - beatLastOpacity[usedBeats]) > 0.006 {
                    beatLastOpacity[usedBeats] = lineAlpha
                    line.opacity = CGFloat(lineAlpha)
                }
                usedBeats += 1
            }
        }

        var usedMeasures = 0
        let firstMeasure = max(0, Int(floor((currentBeat - pickup) / beatsPerMeasure)))
        for m in firstMeasure..<(firstMeasure + Self.measureLinePoolSize) {
            let mBeat = pickup + Double(m) * beatsPerMeasure
            if mBeat < currentBeat - 0.01 { continue }
            if mBeat > endBeat { break }
            let dist = Float((mBeat - currentBeat) * Double(speedUnit))
            if dist <= Self.runwayLength && usedMeasures < Self.measureLinePoolSize {
                let fade = min(1.0, max(0.0, (Self.runwayLength - dist) / 2.2))
                let lineAlpha = measureAlphaBase * fade
                let line = measureLineNodes[usedMeasures]
                line.isHidden = false
                line.simdPosition = SIMD3<Float>(0, 0.004, -dist)
                if abs(lineAlpha - measureLastOpacity[usedMeasures]) > 0.006 {
                    measureLastOpacity[usedMeasures] = lineAlpha
                    line.opacity = CGFloat(lineAlpha)
                }
                usedMeasures += 1
            }
        }

        while usedMeasures < Self.measureLinePoolSize {
            if !measureLineNodes[usedMeasures].isHidden {
                measureLineNodes[usedMeasures].isHidden = true
            }
            usedMeasures += 1
        }
        while usedBeats < Self.beatLinePoolSize {
            if !beatLineNodes[usedBeats].isHidden {
                beatLineNodes[usedBeats].isHidden = true
            }
            usedBeats += 1
        }
    }

    // MARK: - Binary Search & Badge Formatting

    private func firstIndexWhereStartAtLeast(notes: [NoteEvent], targetBeat: Double) -> Int {
        var lo = 0
        var hi = notes.count
        while lo < hi {
            let mid = (lo + hi) >> 1
            if notes[mid].startBeat < targetBeat {
                lo = mid + 1
            } else {
                hi = mid
            }
        }
        return lo
    }

    private func formatBadgeText(
        note: NoteEvent,
        mode: NoteBadgeMode,
        preferFlats: Bool,
        rootPc: Int
    ) -> String {
        switch mode {
        case .finger:
            let clamped = max(1, min(5, note.finger))
            return "\(clamped)"
        case .solfege:
            return PianoStageMetrics.solfegeLabel(note.midi, preferFlats: preferFlats, rootPc: rootPc)
        case .note:
            return PianoStageMetrics.noteLabel(note.midi, preferFlats: preferFlats)
        case .jianpu:
            return PianoStageMetrics.jianpuLabel(note.midi, preferFlats: preferFlats, rootPc: rootPc)
        case .none:
            return ""
        }
    }

    // MARK: - Geometry & Pool Construction

    private func buildBackdrop() {
        let runwayW = CGFloat(PianoStageMetrics.keyboardTotalWidth + 0.30)
        let plane = SCNPlane(width: runwayW, height: CGFloat(Self.runwayLength))
        backdropMaterial.lightingModel = .constant
        backdropMaterial.diffuse.contents = darkBackdropImage
        backdropMaterial.isDoubleSided = true
        plane.materials = [backdropMaterial]

        let node = SCNNode(geometry: plane)
        node.name = "WaterfallBackdrop"
        node.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
        node.simdPosition = SIMD3<Float>(0, -0.02, -Self.runwayLength * 0.5)
        node.renderingOrder = 0
        runwayNode.addChildNode(node)
    }

    private func buildStrikeLine() {
        let totalW = CGFloat(PianoStageMetrics.keyboardTotalWidth)
        let railGeo = SCNBox(width: totalW + 0.12, height: 0.022, length: 0.036, chamferRadius: 0.005)
        strikeRailMaterial.lightingModel = .constant
        strikeRailMaterial.diffuse.contents = UIColor(red: 0.992, green: 0.902, blue: 0.541, alpha: 1.0)
        strikeRailMaterial.blendMode = .add
        strikeRailMaterial.writesToDepthBuffer = false
        strikeRailMaterial.transparency = 0.72
        railGeo.materials = [strikeRailMaterial]

        let railNode = SCNNode(geometry: railGeo)
        railNode.simdPosition = SIMD3<Float>(0, 0.020, 0.0)
        railNode.renderingOrder = 3
        runwayNode.addChildNode(railNode)

        let haloGeo = SCNPlane(width: totalW + 0.25, height: 0.24)
        strikeHaloMaterial.lightingModel = .constant
        strikeHaloMaterial.diffuse.contents = sparkImage
        strikeHaloMaterial.multiply.contents = UIColor(red: 0.961, green: 0.620, blue: 0.043, alpha: 1.0) // #f59e0b
        strikeHaloMaterial.blendMode = .add
        strikeHaloMaterial.writesToDepthBuffer = false
        strikeHaloMaterial.transparency = 0.24
        haloGeo.materials = [strikeHaloMaterial]

        let haloNode = SCNNode(geometry: haloGeo)
        haloNode.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
        haloNode.simdPosition = SIMD3<Float>(0, 0.008, -0.02)
        haloNode.renderingOrder = 2
        runwayNode.addChildNode(haloNode)
    }

    /// Creates a chamfered glass-ribbon unit bar matching `WaterfallNotes3D.ts`'s `createUnitBarGeometry()`:
    /// X in [-0.5, 0.5], Y in [0, 1], Z in [-1, 0] (0 = strike end, -1 = far end),
    /// with UV.x = heightFrac (0..1) and UV.y = zFrac (0 at strike end .. 1 at far end).
    private static func createUnitRibbonBarGeometry() -> SCNGeometry {
        let hw: Float = 0.5
        let b: Float = 0.12
        let shoulderY: Float = 1.0 - b * 1.4

        // Build CCW 2D cross-section profile around perimeter (bottom -> right -> top-right curve -> top -> top-left curve -> left)
        var profile: [SIMD2<Float>] = []
        profile.append(SIMD2<Float>(-hw, 0.0))
        profile.append(SIMD2<Float>(hw, 0.0))
        profile.append(SIMD2<Float>(hw, shoulderY))

        let curveSteps = 4
        for step in 1...curveSteps {
            let t = Float(step) / Float(curveSteps)
            let omt = 1.0 - t
            let px = omt * omt * hw + 2.0 * omt * t * hw + t * t * (hw - b)
            let py = omt * omt * shoulderY + 2.0 * omt * t * 1.0 + t * t * 1.0
            profile.append(SIMD2<Float>(px, py))
        }
        profile.append(SIMD2<Float>(-hw + b, 1.0))
        for step in 1...curveSteps {
            let t = Float(step) / Float(curveSteps)
            let omt = 1.0 - t
            let px = omt * omt * (-hw + b) + 2.0 * omt * t * (-hw) + t * t * (-hw)
            let py = omt * omt * 1.0 + 2.0 * omt * t * 1.0 + t * t * shoulderY
            profile.append(SIMD2<Float>(px, py))
        }

        // Compute outward 2D normals for each perimeter vertex (smooth on rounded shoulders, crisp on flat edges)
        let nPts = profile.count
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var uvs: [SIMD2<Float>] = []
        var indices: [UInt16] = []

        func appendQuad(
            p0: SIMD3<Float>, n0: SIMD3<Float>, uv0: SIMD2<Float>,
            p1: SIMD3<Float>, n1: SIMD3<Float>, uv1: SIMD2<Float>,
            p2: SIMD3<Float>, n2: SIMD3<Float>, uv2: SIMD2<Float>,
            p3: SIMD3<Float>, n3: SIMD3<Float>, uv3: SIMD2<Float>
        ) {
            let base = UInt16(positions.count)
            positions.append(contentsOf: [p0, p1, p2, p3])
            normals.append(contentsOf: [n0, n1, n2, n3])
            uvs.append(contentsOf: [uv0, uv1, uv2, uv3])
            indices.append(contentsOf: [base, base + 1, base + 2, base, base + 2, base + 3])
        }

        // Compute edge normals for smooth shoulder interpolation
        var edgeNormals: [SIMD2<Float>] = []
        edgeNormals.reserveCapacity(nPts)
        for i in 0..<nPts {
            let a = profile[i]
            let c = profile[(i + 1) % nPts]
            let edge = c - a
            let len = max(1e-6, simd_length(edge))
            // Outward right-hand normal for CCW profile
            edgeNormals.append(SIMD2<Float>(edge.y / len, -edge.x / len))
        }

        // Side & rounded-top extruded faces along Z in [0 (front/strike), -1 (back/far)]
        for i in 0..<nPts {
            let j = (i + 1) % nPts
            let a = profile[i]
            let c = profile[j]
            let prevEdgeN = edgeNormals[(i - 1 + nPts) % nPts]
            let currEdgeN = edgeNormals[i]
            let nextEdgeN = edgeNormals[j]

            let smoothA = simd_dot(prevEdgeN, currEdgeN) > 0.65
                ? simd_normalize(prevEdgeN + currEdgeN)
                : currEdgeN
            let smoothC = simd_dot(currEdgeN, nextEdgeN) > 0.65
                ? simd_normalize(currEdgeN + nextEdgeN)
                : currEdgeN

            let na = SIMD3<Float>(smoothA.x, smoothA.y, 0.0)
            let nc = SIMD3<Float>(smoothC.x, smoothC.y, 0.0)

            // Front z = 0 (zFrac = 0), Back z = -1 (zFrac = 1).
            // Wind CCW from exterior (a_front -> a_back -> c_back -> c_front) so geometric normal points outward.
            appendQuad(
                p0: SIMD3<Float>(a.x, a.y, 0.0), n0: na, uv0: SIMD2<Float>(a.y, 0.0),
                p1: SIMD3<Float>(a.x, a.y, -1.0), n1: na, uv1: SIMD2<Float>(a.y, 1.0),
                p2: SIMD3<Float>(c.x, c.y, -1.0), n2: nc, uv2: SIMD2<Float>(c.y, 1.0),
                p3: SIMD3<Float>(c.x, c.y, 0.0), n3: nc, uv3: SIMD2<Float>(c.y, 0.0)
            )
        }

        // Front cap (Z = 0, normal +Z, zFrac = 0)
        let frontCenterIdx = UInt16(positions.count)
        positions.append(SIMD3<Float>(0.0, 0.5, 0.0))
        normals.append(SIMD3<Float>(0.0, 0.0, 1.0))
        uvs.append(SIMD2<Float>(0.5, 0.0))
        let frontRingStart = UInt16(positions.count)
        for pt in profile {
            positions.append(SIMD3<Float>(pt.x, pt.y, 0.0))
            normals.append(SIMD3<Float>(0.0, 0.0, 1.0))
            uvs.append(SIMD2<Float>(pt.y, 0.0))
        }
        for i in 0..<nPts {
            let next = (i + 1) % nPts
            indices.append(contentsOf: [frontCenterIdx, frontRingStart + UInt16(i), frontRingStart + UInt16(next)])
        }

        // Back cap (Z = -1, normal -Z, zFrac = 1)
        let backCenterIdx = UInt16(positions.count)
        positions.append(SIMD3<Float>(0.0, 0.5, -1.0))
        normals.append(SIMD3<Float>(0.0, 0.0, -1.0))
        uvs.append(SIMD2<Float>(0.5, 1.0))
        let backRingStart = UInt16(positions.count)
        for pt in profile {
            positions.append(SIMD3<Float>(pt.x, pt.y, -1.0))
            normals.append(SIMD3<Float>(0.0, 0.0, -1.0))
            uvs.append(SIMD2<Float>(pt.y, 1.0))
        }
        for i in 0..<nPts {
            let next = (i + 1) % nPts
            indices.append(contentsOf: [backCenterIdx, backRingStart + UInt16(next), backRingStart + UInt16(i)])
        }

        let posSource = makeFloat3Source(positions, semantic: .vertex)
        let normSource = makeFloat3Source(normals, semantic: .normal)
        let uvSource = makeFloat2Source(uvs, semantic: .texcoord)
        let indexData = indices.withUnsafeBufferPointer { Data(buffer: $0) }
        let element = SCNGeometryElement(
            data: indexData,
            primitiveType: .triangles,
            primitiveCount: indices.count / 3,
            bytesPerIndex: MemoryLayout<UInt16>.size
        )
        return SCNGeometry(sources: [posSource, normSource, uvSource], elements: [element])
    }

    private func buildBarAndTipPools() {
        let unitBarTemplate = Self.createUnitRibbonBarGeometry()
        let tipPlaneTemplate = SCNPlane(width: 1.0, height: 1.0)

        barNodes.reserveCapacity(Self.barPoolSize)
        barMaterials.reserveCapacity(Self.barPoolSize)
        barHandAssigned = Array(repeating: -1, count: Self.barPoolSize)
        barLastAlphaParams = Array(repeating: SIMD3<Float>(repeating: -1), count: Self.barPoolSize)

        tipNodes.reserveCapacity(Self.barPoolSize)
        tipMaterials.reserveCapacity(Self.barPoolSize)
        tipHandAssigned = Array(repeating: -1, count: Self.barPoolSize)
        tipLastOpacity = Array(repeating: -1, count: Self.barPoolSize)

        let horizonVal = NSValue(scnVector3: horizonColorVector)
        let defaultBase = NSValue(scnVector3: SCNVector3(Self.lhBaseLin.x, Self.lhBaseLin.y, Self.lhBaseLin.z))
        let defaultBright = NSValue(scnVector3: SCNVector3(Self.lhBrightLin.x, Self.lhBrightLin.y, Self.lhBrightLin.z))

        for idx in 0..<Self.barPoolSize {
            let geom = unitBarTemplate.copy() as! SCNGeometry
            let mat = SCNMaterial()
            mat.lightingModel = .constant
            mat.diffuse.contents = whitePixelImage
            mat.writesToDepthBuffer = true
            mat.readsFromDepthBuffer = true
            mat.blendMode = .alpha
            mat.shaderModifiers = [.fragment: Self.barFragmentModifier]
            mat.setValue(NSValue(scnVector4: SCNVector4(0, 1, 0.72, 0)), forKey: "pvBarParams")
            mat.setValue(NSValue(scnVector4: SCNVector4(0.9, 1.0, 1.15, 0)), forKey: "pvAlphaParams")
            mat.setValue(defaultBase, forKey: "pvBaseCol")
            mat.setValue(defaultBright, forKey: "pvBrightCol")
            mat.setValue(horizonVal, forKey: "pvHorizonCol")
            geom.materials = [mat]

            let barNode = SCNNode(geometry: geom)
            barNode.name = "WaterfallBar_\(idx)"
            barNode.isHidden = true
            barNode.castsShadow = false
            barNode.renderingOrder = 1
            runwayNode.addChildNode(barNode)
            barNodes.append(barNode)
            barMaterials.append(mat)

            // Independent glowing leading-edge tip strip
            let tipGeo = tipPlaneTemplate.copy() as! SCNPlane
            let tipMat = SCNMaterial()
            tipMat.lightingModel = .constant
            tipMat.diffuse.contents = tipImage
            tipMat.blendMode = .add
            tipMat.writesToDepthBuffer = false
            tipMat.readsFromDepthBuffer = true
            tipGeo.materials = [tipMat]

            let tipNode = SCNNode(geometry: tipGeo)
            tipNode.name = "WaterfallTip_\(idx)"
            tipNode.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
            tipNode.isHidden = true
            tipNode.castsShadow = false
            tipNode.renderingOrder = 4
            runwayNode.addChildNode(tipNode)
            tipNodes.append(tipNode)
            tipMaterials.append(tipMat)
        }
    }

    private func buildBadgePool() {
        let templatePlane = SCNPlane(width: 1.0, height: 1.0)
        let billboardConstraint = SCNBillboardConstraint()
        billboardConstraint.freeAxes = [.X, .Y]

        badgeNodes.reserveCapacity(Self.badgePoolSize)
        badgeMaterials.reserveCapacity(Self.badgePoolSize)
        badgeAssignedKeys = Array(repeating: "", count: Self.badgePoolSize)
        badgeLastOpacity = Array(repeating: -1, count: Self.badgePoolSize)

        for idx in 0..<Self.badgePoolSize {
            let plane = templatePlane.copy() as! SCNPlane
            let mat = SCNMaterial()
            mat.lightingModel = .constant
            mat.writesToDepthBuffer = false
            mat.readsFromDepthBuffer = true
            plane.materials = [mat]

            let node = SCNNode(geometry: plane)
            node.name = "WaterfallBadge_\(idx)"
            node.constraints = [billboardConstraint]
            node.isHidden = true
            node.renderingOrder = 6
            runwayNode.addChildNode(node)

            badgeNodes.append(node)
            badgeMaterials.append(mat)
        }
    }

    private func buildGridLinePools() {
        let totalW = CGFloat(PianoStageMetrics.keyboardTotalWidth + 0.10)

        measureMaterial.lightingModel = .constant
        measureMaterial.writesToDepthBuffer = false

        beatMaterial.lightingModel = .constant
        beatMaterial.writesToDepthBuffer = false

        let measureGeo = SCNPlane(width: totalW, height: 0.032)
        measureGeo.materials = [measureMaterial]

        let beatGeo = SCNPlane(width: totalW, height: 0.014)
        beatGeo.materials = [beatMaterial]

        measureLineNodes.reserveCapacity(Self.measureLinePoolSize)
        measureLastOpacity = Array(repeating: -1, count: Self.measureLinePoolSize)
        for _ in 0..<Self.measureLinePoolSize {
            let node = SCNNode(geometry: measureGeo)
            node.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
            node.isHidden = true
            node.renderingOrder = 1
            runwayNode.addChildNode(node)
            measureLineNodes.append(node)
        }

        beatLineNodes.reserveCapacity(Self.beatLinePoolSize)
        beatLastOpacity = Array(repeating: -1, count: Self.beatLinePoolSize)
        for _ in 0..<Self.beatLinePoolSize {
            let node = SCNNode(geometry: beatGeo)
            node.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
            node.isHidden = true
            node.renderingOrder = 1
            runwayNode.addChildNode(node)
            beatLineNodes.append(node)
        }
    }

    private func buildSparkPool() {
        let planeTemplate = SCNPlane(width: 1.0, height: 1.0)
        let billboard = SCNBillboardConstraint()
        billboard.freeAxes = [.X, .Y]

        sparkNodes.reserveCapacity(Self.sparkPoolSize)
        sparkMaterials.reserveCapacity(Self.sparkPoolSize)
        sparkHandAssigned = Array(repeating: -1, count: Self.sparkPoolSize)
        sparkLastOpacity = Array(repeating: -1, count: Self.sparkPoolSize)

        for idx in 0..<Self.sparkPoolSize {
            let plane = planeTemplate.copy() as! SCNPlane
            let mat = SCNMaterial()
            mat.lightingModel = .constant
            mat.diffuse.contents = sparkImage
            mat.blendMode = .add
            mat.writesToDepthBuffer = false
            plane.materials = [mat]

            let node = SCNNode(geometry: plane)
            node.name = "WaterfallSpark_\(idx)"
            node.constraints = [billboard]
            node.isHidden = true
            node.renderingOrder = 7
            runwayNode.addChildNode(node)

            sparkNodes.append(node)
            sparkMaterials.append(mat)
        }
    }

    // MARK: - Procedural Textures

    private static func createBackdropImage(isDark: Bool) -> UIImage {
        let size = CGSize(width: 2048, height: 256)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            let colorSpace = CGColorSpaceCreateDeviceRGB()

            let colors: [CGColor]
            if isDark {
                colors = [
                    UIColor(red: 0.035, green: 0.047, blue: 0.078, alpha: 1.0).cgColor, // #090c14
                    UIColor(red: 0.039, green: 0.051, blue: 0.086, alpha: 1.0).cgColor, // #0a0d16
                    UIColor(red: 0.035, green: 0.043, blue: 0.071, alpha: 1.0).cgColor, // #090b12
                    UIColor(red: 0.024, green: 0.031, blue: 0.055, alpha: 1.0).cgColor, // #06080e
                ]
            } else {
                colors = [
                    UIColor(red: 0.902, green: 0.918, blue: 0.949, alpha: 1.0).cgColor, // #e6eaf2
                    UIColor(red: 0.886, green: 0.906, blue: 0.941, alpha: 1.0).cgColor, // #e2e7f0
                    UIColor(red: 0.867, green: 0.890, blue: 0.933, alpha: 1.0).cgColor, // #dde3ee
                    UIColor(red: 0.847, green: 0.875, blue: 0.922, alpha: 1.0).cgColor, // #d8dfeb
                ]
            }
            if let gradient = CGGradient(colorsSpace: colorSpace, colors: colors as CFArray, locations: [0.0, 0.22, 0.85, 1.0]) {
                cg.drawLinearGradient(
                    gradient,
                    start: CGPoint(x: 0, y: 0),
                    end: CGPoint(x: 0, y: size.height),
                    options: []
                )
            }

            let runwayW = PianoStageMetrics.keyboardTotalWidth + 0.30
            let halfW = runwayW * 0.5
            func toPxX(_ worldX: Float) -> CGFloat {
                CGFloat((worldX + halfW) / runwayW) * size.width
            }

            // 36 black-key lane tints
            let laneColor = isDark
                ? UIColor(red: 0.012, green: 0.020, blue: 0.039, alpha: 0.38).cgColor
                : UIColor(red: 0.773, green: 0.808, blue: 0.867, alpha: 0.62).cgColor
            cg.setFillColor(laneColor)
            for spec in PianoStageMetrics.allKeySpecs where spec.isBlack {
                let laneW = spec.width * 0.98
                let x0 = toPxX(spec.x - laneW * 0.5)
                let x1 = toPxX(spec.x + laneW * 0.5)
                cg.fill(CGRect(x: x0, y: 0, width: max(1.0, x1 - x0), height: size.height))
            }

            // 8 C-octave vertical dividers
            let dividerColor = isDark
                ? UIColor(red: 0.580, green: 0.639, blue: 0.722, alpha: 0.16).cgColor
                : UIColor(red: 0.580, green: 0.639, blue: 0.722, alpha: 0.42).cgColor
            cg.setFillColor(dividerColor)
            for spec in PianoStageMetrics.allKeySpecs where !spec.isBlack && (spec.midi % 12 == 0) {
                let cx = spec.x - spec.width * 0.5 - 0.006
                let x0 = toPxX(cx - 0.007)
                let pw = max(1.5, toPxX(cx + 0.007) - x0)
                cg.fill(CGRect(x: x0, y: 0, width: pw, height: size.height))
            }
        }
    }

    private static func createTipImage() -> UIImage {
        let w = 128
        let h = 32
        var rgba = [UInt8](repeating: 0, count: w * h * 4)
        func smoothstep(_ e0: Float, _ e1: Float, _ x: Float) -> Float {
            let t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
            return t * t * (3.0 - 2.0 * t)
        }
        for py in 0..<h {
            let v = (Float(py) + 0.5) / Float(h)
            let softY = smoothstep(0.0, 0.35, v) * smoothstep(1.0, 0.65, v)
            for px in 0..<w {
                let u = (Float(px) + 0.5) / Float(w)
                let softX = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u)
                let a = UInt8(max(0, min(255, Int((softX * softY * 255.0).rounded()))))
                let off = (py * w + px) * 4
                rgba[off] = 255
                rgba[off + 1] = 255
                rgba[off + 2] = 255
                rgba[off + 3] = a
            }
        }
        let colorSpace = CGColorSpaceCreateDeviceRGB()
        let bitmapInfo = CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue)
        guard let provider = CGDataProvider(data: Data(rgba) as CFData),
              let cgImage = CGImage(
                  width: w,
                  height: h,
                  bitsPerComponent: 8,
                  bitsPerPixel: 32,
                  bytesPerRow: w * 4,
                  space: colorSpace,
                  bitmapInfo: bitmapInfo,
                  provider: provider,
                  decode: nil,
                  shouldInterpolate: true,
                  intent: .defaultIntent
              ) else {
            return createWhitePixelImage()
        }
        return UIImage(cgImage: cgImage)
    }

    private static func createWhitePixelImage() -> UIImage {
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 4, height: 4))
        return renderer.image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: 4, height: 4))
        }
    }

    private static func createSparkImage() -> UIImage {
        let size = CGSize(width: 128, height: 128)
        let renderer = UIGraphicsImageRenderer(size: size)
        return renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))
            let colorSpace = CGColorSpaceCreateDeviceRGB()
            let colors = [
                UIColor(white: 1.0, alpha: 1.0).cgColor,
                UIColor(white: 1.0, alpha: 0.74).cgColor,
                UIColor(white: 1.0, alpha: 0.20).cgColor,
                UIColor(white: 1.0, alpha: 0.0).cgColor,
            ] as CFArray
            if let grad = CGGradient(colorsSpace: colorSpace, colors: colors, locations: [0.0, 0.32, 0.68, 1.0]) {
                let center = CGPoint(x: 64, y: 64)
                cg.drawRadialGradient(grad, startCenter: center, startRadius: 2, endCenter: center, endRadius: 64, options: [])
            }
        }
    }

    private func badgeTexture(for cacheKey: String, hand: Hand, text: String) -> (image: UIImage, aspect: Float) {
        if let existing = badgeTextureCache[cacheKey] {
            return existing
        }
        if badgeTextureCache.count >= maxCachedBadges {
            badgeTextureCache.removeAll(keepingCapacity: true)
        }

        let isRight = hand == .right
        let heightPx: CGFloat = 128
        let fontSize: CGFloat = text.count <= 1 ? 68 : (text.count <= 2 ? 56 : 48)
        let font = UIFont.systemFont(ofSize: fontSize, weight: .heavy)
        let attrs: [NSAttributedString.Key: Any] = [
            .font: font,
            .foregroundColor: isRight
                ? UIColor(red: 0.996, green: 0.953, blue: 0.780, alpha: 1.0) // #fef3c7
                : UIColor(red: 0.878, green: 0.949, blue: 0.996, alpha: 1.0), // #e0f2fe
        ]
        let textSize = (text as NSString).size(withAttributes: attrs)
        let widthPx = max(heightPx, min(360, ceil(textSize.width + 48)))
        let size = CGSize(width: widthPx, height: heightPx)

        let renderer = UIGraphicsImageRenderer(size: size)
        let image = renderer.image { ctx in
            let cg = ctx.cgContext
            cg.clear(CGRect(origin: .zero, size: size))

            let insetRect = CGRect(origin: .zero, size: size).insetBy(dx: 8, dy: 8)
            let pillPath = UIBezierPath(roundedRect: insetRect, cornerRadius: insetRect.height * 0.5)

            let fillColor = isRight
                ? UIColor(red: 28.0 / 255.0, green: 17.0 / 255.0, blue: 3.0 / 255.0, alpha: 0.88)
                : UIColor(red: 4.0 / 255.0, green: 22.0 / 255.0, blue: 34.0 / 255.0, alpha: 0.88)
            fillColor.setFill()
            pillPath.fill()

            let strokeColor = isRight
                ? UIColor(red: 253.0 / 255.0, green: 224.0 / 255.0, blue: 71.0 / 255.0, alpha: 0.94)
                : UIColor(red: 125.0 / 255.0, green: 211.0 / 255.0, blue: 252.0 / 255.0, alpha: 0.94)
            strokeColor.setStroke()
            pillPath.lineWidth = 6.0
            pillPath.stroke()

            let textRect = CGRect(
                x: (size.width - textSize.width) * 0.5,
                y: (size.height - textSize.height) * 0.5 + 1.0,
                width: textSize.width,
                height: textSize.height
            )
            (text as NSString).draw(in: textRect, withAttributes: attrs)
        }

        let entry = (image: image, aspect: Float(widthPx / heightPx))
        badgeTextureCache[cacheKey] = entry
        return entry
    }

    // MARK: - Packed Geometry Source Helpers

    private static func makeFloat2Source(_ vectors: [SIMD2<Float>], semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
        var packed: [Float] = []
        packed.reserveCapacity(vectors.count * 2)
        for v in vectors {
            packed.append(v.x)
            packed.append(v.y)
        }
        let data = packed.withUnsafeBufferPointer { Data(buffer: $0) }
        return SCNGeometrySource(
            data: data,
            semantic: semantic,
            vectorCount: vectors.count,
            usesFloatComponents: true,
            componentsPerVector: 2,
            bytesPerComponent: MemoryLayout<Float>.size,
            dataOffset: 0,
            dataStride: MemoryLayout<Float>.size * 2
        )
    }

    private static func makeFloat3Source(_ vectors: [SIMD3<Float>], semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
        var packed: [Float] = []
        packed.reserveCapacity(vectors.count * 3)
        for v in vectors {
            packed.append(v.x)
            packed.append(v.y)
            packed.append(v.z)
        }
        let data = packed.withUnsafeBufferPointer { Data(buffer: $0) }
        return SCNGeometrySource(
            data: data,
            semantic: semantic,
            vectorCount: vectors.count,
            usesFloatComponents: true,
            componentsPerVector: 3,
            bytesPerComponent: MemoryLayout<Float>.size,
            dataOffset: 0,
            dataStride: MemoryLayout<Float>.size * 3
        )
    }
}
