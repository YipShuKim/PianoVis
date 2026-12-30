import Foundation
import MediaPlayer
import UIKit

enum RemotePlaybackCommand: Equatable {
    case play
    case pause
    case togglePlayPause
    case nextTrack
    case previousTrack
    case seekToTime(Double)
}

struct NowPlayingCommandHandlers {
    var onPlay: () -> Void
    var onPause: () -> Void
    var onTogglePlayPause: () -> Void
    var onNextTrack: () -> Void
    var onPreviousTrack: () -> Void
    var onSeekToTime: (Double) -> Void
}

enum NowPlayingMetadataBuilder {
    static func buildInfo(
        song: SongDefinition,
        snapshot: PlaybackSnapshot,
        playlistState: PlaylistState,
        language: AppLanguage,
        artwork: MPMediaItemArtwork?
    ) -> [String: Any] {
        let title = song.meta.displayTitle(language: language)
        let composer = song.meta.displayComposer(language: language)
        let albumTitle: String
        if playlistState.totalCount > 0 {
            albumTitle = "PianoVis · \(playlistState.source.formattedLabel(language: language))"
        } else {
            albumTitle = "PianoVis"
        }

        let duration = max(0.0, snapshot.totalTimeSec > 0 ? snapshot.totalTimeSec : song.meta.displayDurationSec)
        let elapsed = max(0.0, min(duration > 0 ? duration : .greatestFiniteMagnitude, snapshot.currentTimeSec))

        var info: [String: Any] = [
            MPMediaItemPropertyTitle: title,
            MPMediaItemPropertyArtist: composer,
            MPMediaItemPropertyAlbumTitle: albumTitle,
            MPMediaItemPropertyPlaybackDuration: duration,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: elapsed,
            MPNowPlayingInfoPropertyPlaybackRate: snapshot.isPlaying ? 1.0 : 0.0,
            MPNowPlayingInfoPropertyDefaultPlaybackRate: 1.0,
            MPNowPlayingInfoPropertyPlaybackQueueIndex: max(0, playlistState.currentIndex),
            MPNowPlayingInfoPropertyPlaybackQueueCount: max(1, playlistState.totalCount),
        ]
        if let artwork {
            info[MPMediaItemPropertyArtwork] = artwork
        }
        return info
    }

    static func makeDefaultArtwork() -> MPMediaItemArtwork {
        let side: CGFloat = 512
        let size = CGSize(width: side, height: side)
        let image = UIGraphicsImageRenderer(size: size).image { ctx in
            let cg = ctx.cgContext
            let colorSpace = CGColorSpaceCreateDeviceRGB()

            // Deep obsidian concert backdrop
            let bgColors = [
                UIColor(red: 14 / 255, green: 18 / 255, blue: 28 / 255, alpha: 1.0).cgColor,
                UIColor(red: 7 / 255, green: 9 / 255, blue: 14 / 255, alpha: 1.0).cgColor,
            ] as CFArray
            if let gradient = CGGradient(colorsSpace: colorSpace, colors: bgColors, locations: [0.0, 1.0]) {
                cg.drawLinearGradient(
                    gradient,
                    start: CGPoint(x: 0, y: 0),
                    end: CGPoint(x: side, y: side),
                    options: []
                )
            }

            // Warm golden radial glow behind piano keys
            let glowColors = [
                UIColor(red: 212 / 255, green: 175 / 255, blue: 90 / 255, alpha: 0.34).cgColor,
                UIColor(red: 212 / 255, green: 175 / 255, blue: 90 / 255, alpha: 0.0).cgColor,
            ] as CFArray
            if let glow = CGGradient(colorsSpace: colorSpace, colors: glowColors, locations: [0.0, 1.0]) {
                cg.drawRadialGradient(
                    glow,
                    startCenter: CGPoint(x: side * 0.5, y: side * 0.44),
                    startRadius: 10,
                    endCenter: CGPoint(x: side * 0.5, y: side * 0.44),
                    endRadius: 230,
                    options: []
                )
            }

            // Subtle golden border frame
            let borderRect = CGRect(x: 24, y: 24, width: side - 48, height: side - 48)
            let borderPath = UIBezierPath(roundedRect: borderRect, cornerRadius: 56)
            UIColor(red: 212 / 255, green: 175 / 255, blue: 90 / 255, alpha: 0.45).setStroke()
            borderPath.lineWidth = 4
            borderPath.stroke()

            // Minimalist stylized grand piano keyboard
            let whiteCount = 7
            let kbWidth: CGFloat = 336
            let kbHeight: CGFloat = 176
            let kbX = (side - kbWidth) * 0.5
            let kbY = side * 0.42
            let keyGap: CGFloat = 4
            let whiteW = (kbWidth - keyGap * CGFloat(whiteCount - 1)) / CGFloat(whiteCount)

            // Gold accent strip above keys
            let accentRect = CGRect(x: kbX, y: kbY - 14, width: kbWidth, height: 6)
            UIColor(red: 248 / 255, green: 216 / 255, blue: 120 / 255, alpha: 0.92).setFill()
            UIBezierPath(roundedRect: accentRect, cornerRadius: 3).fill()

            for i in 0..<whiteCount {
                let x = kbX + CGFloat(i) * (whiteW + keyGap)
                let rect = CGRect(x: x, y: kbY, width: whiteW, height: kbHeight)
                UIColor(red: 246 / 255, green: 243 / 255, blue: 235 / 255, alpha: 0.96).setFill()
                UIBezierPath(roundedRect: rect, cornerRadius: 8).fill()
            }

            let blackPositions = [0, 1, 3, 4, 5]
            let blackW = whiteW * 0.62
            let blackH = kbHeight * 0.58
            for idx in blackPositions {
                let x = kbX + CGFloat(idx + 1) * (whiteW + keyGap) - keyGap * 0.5 - blackW * 0.5
                let rect = CGRect(x: x, y: kbY, width: blackW, height: blackH)
                UIColor(red: 20 / 255, green: 24 / 255, blue: 34 / 255, alpha: 1.0).setFill()
                UIBezierPath(roundedRect: rect, cornerRadius: 6).fill()
            }

            // Falling golden note bars hinting at visualizer
            let bars: [(CGFloat, CGFloat, CGFloat)] = [
                (kbX + 12, 108, 72),
                (kbX + 108, 78, 102),
                (kbX + 204, 120, 60),
                (kbX + 286, 88, 92),
            ]
            for (bx, by, bh) in bars {
                let barRect = CGRect(x: bx, y: by, width: 32, height: bh)
                UIColor(red: 235 / 255, green: 196 / 255, blue: 96 / 255, alpha: 0.85).setFill()
                UIBezierPath(roundedRect: barRect, cornerRadius: 10).fill()
            }
        }
        return MPMediaItemArtwork(boundsSize: size) { _ in image }
    }
}

@MainActor
final class NowPlayingManager {
    static let shared = NowPlayingManager()

    private var handlers: NowPlayingCommandHandlers?
    private var isRegistered = false
    private(set) var lastPublishedInfo: [String: Any]?
    private lazy var cachedArtwork: MPMediaItemArtwork = NowPlayingMetadataBuilder.makeDefaultArtwork()

    private init() {}

    func configure(handlers: NowPlayingCommandHandlers) {
        self.handlers = handlers
        guard !PianoAudioEngine.usesOfflineAudio, !isRegistered else { return }
        isRegistered = true

        let center = MPRemoteCommandCenter.shared()

        center.playCommand.addTarget { [weak self] _ in
            self?.dispatchFromRemote(.play) == true ? .success : .noActionableNowPlayingItem
        }
        center.pauseCommand.addTarget { [weak self] _ in
            self?.dispatchFromRemote(.pause) == true ? .success : .noActionableNowPlayingItem
        }
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            self?.dispatchFromRemote(.togglePlayPause) == true ? .success : .noActionableNowPlayingItem
        }
        center.nextTrackCommand.addTarget { [weak self] _ in
            self?.dispatchFromRemote(.nextTrack) == true ? .success : .noActionableNowPlayingItem
        }
        center.previousTrackCommand.addTarget { [weak self] _ in
            self?.dispatchFromRemote(.previousTrack) == true ? .success : .noActionableNowPlayingItem
        }
        center.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let positionEvent = event as? MPChangePlaybackPositionCommandEvent else {
                return .commandFailed
            }
            return self?.dispatchFromRemote(.seekToTime(positionEvent.positionTime)) == true
                ? .success
                : .noActionableNowPlayingItem
        }
    }

    private func dispatchFromRemote(_ command: RemotePlaybackCommand) -> Bool {
        if Thread.isMainThread {
            return handleRemoteCommand(command)
        }
        var handled = false
        DispatchQueue.main.sync {
            handled = MainActor.assumeIsolated {
                self.handleRemoteCommand(command)
            }
        }
        return handled
    }

    @discardableResult
    func handleRemoteCommand(_ command: RemotePlaybackCommand) -> Bool {
        guard let handlers else { return false }
        switch command {
        case .play:
            handlers.onPlay()
        case .pause:
            handlers.onPause()
        case .togglePlayPause:
            handlers.onTogglePlayPause()
        case .nextTrack:
            handlers.onNextTrack()
        case .previousTrack:
            handlers.onPreviousTrack()
        case .seekToTime(let seconds):
            handlers.onSeekToTime(seconds)
        }
        return true
    }

    func update(
        song: SongDefinition,
        snapshot: PlaybackSnapshot,
        playlistState: PlaylistState,
        language: AppLanguage
    ) {
        guard !PianoAudioEngine.usesOfflineAudio else { return }
        let center = MPRemoteCommandCenter.shared()
        let hasQueue = playlistState.totalCount > 0
        center.playCommand.isEnabled = true
        center.pauseCommand.isEnabled = true
        center.togglePlayPauseCommand.isEnabled = true
        center.changePlaybackPositionCommand.isEnabled = true
        center.nextTrackCommand.isEnabled = hasQueue
        center.previousTrackCommand.isEnabled = hasQueue

        let info = NowPlayingMetadataBuilder.buildInfo(
            song: song,
            snapshot: snapshot,
            playlistState: playlistState,
            language: language,
            artwork: cachedArtwork
        )
        let infoCenter = MPNowPlayingInfoCenter.default()
        infoCenter.nowPlayingInfo = info
        infoCenter.playbackState = snapshot.isPlaying ? .playing : .paused
        lastPublishedInfo = info
    }

    func clear() {
        guard !PianoAudioEngine.usesOfflineAudio else { return }
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.isEnabled = false
        center.pauseCommand.isEnabled = false
        center.togglePlayPauseCommand.isEnabled = false
        center.changePlaybackPositionCommand.isEnabled = false
        center.nextTrackCommand.isEnabled = false
        center.previousTrackCommand.isEnabled = false

        let infoCenter = MPNowPlayingInfoCenter.default()
        infoCenter.nowPlayingInfo = nil
        infoCenter.playbackState = .stopped
        lastPublishedInfo = nil
    }
}
