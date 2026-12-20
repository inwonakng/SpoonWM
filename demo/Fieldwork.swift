import AppKit

// Three ordinary, resizable windows. All their content is local sample data.
let titles = ["tides.swift", "Station 04", "Field notes"]
let folder = CommandLine.arguments[1]
let app = NSApplication.shared
var windows: [NSWindow] = []

let pin = NSButton(checkboxWithTitle: "Pin log", target: nil, action: nil)
let logView = NSScrollView()

class LogRows: NSView {
    override var isFlipped: Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        let notes = ["Arrive before low tide.", "Calibrate the depth gauge.", "Mark the waterline on piling 4.",
                     "Collect samples at 10:00.", "Repeat at the south steps.", "Upload readings to Station 04.",
                     "Photograph the east marker.", "Record the wind direction.", "Inspect the mooring line.",
                     "Check the buoy battery.", "Measure surface temperature.", "Log the return tide."]
        let pad = min(48, bounds.width * 0.06), width = bounds.width - 2 * pad
        for i in 0..<Int(bounds.height / 60) {
            let y = CGFloat(i) * 60
            NSColor.brown.withAlphaComponent(0.22).setFill()
            NSRect(x: pad, y: y + 40, width: width, height: 1).fill()
            String(format: "%02d", i + 1).draw(at: NSPoint(x: pad, y: y + 2), withAttributes: [
                .font: NSFont.monospacedSystemFont(ofSize: 17, weight: .regular), .foregroundColor: NSColor.brown])
            notes[i % notes.count].draw(at: NSPoint(x: pad + 44, y: y), withAttributes: [
                .font: NSFont.systemFont(ofSize: min(23, (width - 44) / 16)), .foregroundColor: NSColor.black])
        }
    }
}

class Page: NSView {
    override var isFlipped: Bool { true }

    override func draw(_ dirtyRect: NSRect) {
        let page = titles.firstIndex(of: window!.title)!
        let w = bounds.width, pad = min(48, w * 0.06)
        let ink = NSColor(srgbRed: 0.10, green: 0.15, blue: 0.22, alpha: 1)
        let mint = NSColor(srgbRed: 0.46, green: 0.90, blue: 0.78, alpha: 1)
        let blue = NSColor(srgbRed: 0.14, green: 0.34, blue: 0.83, alpha: 1)
        let paper = NSColor(srgbRed: 1, green: 0.96, blue: 0.86, alpha: 1)
        let background = [ink, .white, paper][page]
        background.setFill()
        bounds.fill()
        let fg: NSColor = page == 0 ? .white : ink
        func label(_ text: String, _ x: CGFloat, _ y: CGFloat, _ size: CGFloat, _ color: NSColor,
                   mono: Bool = false, bold: Bool = false) {
            let font = mono ? NSFont.monospacedSystemFont(ofSize: size, weight: .regular)
                            : NSFont.systemFont(ofSize: size, weight: bold ? .bold : .regular)
            text.draw(at: NSPoint(x: x, y: y), withAttributes: [.font: font, .foregroundColor: color])
        }
        label(titles[page], 92, 8, 14, fg, bold: true)
        fg.withAlphaComponent(0.12).setFill()
        NSRect(x: 0, y: 38, width: w, height: 1).fill()
        switch page {
        case 0:
            let source = """
            import Foundation

            // Height above chart datum
            struct Tide {
                let hour: Double
                let height: Double
            }

            func forecast(at t: Double) -> Tide {
                let phase = (t - 4) * .pi / 6
                let level = 1.8 + cos(phase)
                return Tide(hour: t, height: level)
            }

            let today = (0..<24).map {
                forecast(at: Double($0))
            }

            // Flag the best sampling windows
            let low = today.filter {
                $0.height < 1.2
            }
            """
            let size = min(21, max(12, (w - 70) / 26))
            for (i, line) in source.components(separatedBy: "\n").enumerated() {
                let y = 68 + CGFloat(i) * size * 1.6
                label(String(format: "%2d", i + 1), 15, y, size, .lightGray, mono: true)
                let color: NSColor = line.hasPrefix("//") ? mint : line.hasPrefix(" ") ? .white : .systemOrange
                label(line, 58, y, size, color, mono: true)
            }
        case 1:
            label("HARBOR  /  TIDE FORECAST", pad, 68, 15, blue, mono: true)
            label("2.8 m", pad, 97, 54, ink, bold: true)
            label("High tide at 04:00", pad, 170, 19, ink)
            let step = (w - 2 * pad) / 48
            let height = min(300, bounds.height * 0.33)
            for i in 0..<48 {
                let h = height * (1.8 + cos((Double(i) / 2 - 4) * .pi / 6)) / 2.8
                (i <= 8 ? blue : blue.withAlphaComponent(0.32)).setFill()
                NSBezierPath(roundedRect: NSRect(x: pad + CGFloat(i) * step, y: 220 + height - h,
                    width: step * 0.72, height: h), xRadius: 3, yRadius: 3).fill()
            }
            for i in 0..<4 {
                label(String(format: "%02d:00", 6 * i), pad + CGFloat(i) * step * 12, 234 + height, 14, ink, mono: true)
            }
            label("Next low tide", pad, 315 + height, 23, ink, bold: true)
            label("10:00     0.8 m", pad, 356 + height, 20, blue, mono: true)
        default:
            label("SURVEY LOG    /    08 JUN", pad, 68, 15, .brown, mono: true)
            label("North pier", pad, 103, 44, ink, bold: true)
        }
    }

    override func layout() {
        super.layout()
        if logView.superview === self {
            pin.setFrameOrigin(NSPoint(x: bounds.width - pin.frame.width - 32, y: 67))
            logView.frame = NSRect(x: 0, y: 185, width: bounds.width, height: max(0, bounds.height - 185))
        }
    }
}

func openPage() {
    let area = NSScreen.main!.visibleFrame
    let window = NSWindow(contentRect: area.insetBy(dx: area.width * 0.23, dy: area.height * 0.17),
        styleMask: [.titled, .closable, .resizable, .miniaturizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.title = titles[windows.count]
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    let page = Page(frame: window.contentView!.bounds)
    window.contentView = page
    if windows.count == 2 {
        page.appearance = NSAppearance(named: .aqua)
        pin.controlSize = .large
        pin.sizeToFit()
        page.addSubview(pin)
        logView.drawsBackground = false
        logView.hasVerticalScroller = true
        logView.frame = page.bounds
        let rows = LogRows(frame: NSRect(x: 0, y: 0, width: logView.contentSize.width, height: 3600))
        rows.autoresizingMask = [.width]
        logView.documentView = rows
        page.addSubview(logView)
        page.needsLayout = true
    }
    window.isReleasedWhenClosed = false
    windows.append(window)
    app.activate()
    window.makeKeyAndOrderFront(nil)
}

// These layers aren't in the accessibility window list. Never include the
// desktop icon layer or fall back to capturing the entire screen.
func captureLayers() -> [[String: Int]] {
    let list = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? []
    return list.compactMap { info in
        guard let pid = info["kCGWindowOwnerPID"] as? Int,
              let id = info["kCGWindowNumber"] as? Int, let layer = info["kCGWindowLayer"] as? Int,
              var frame = info["kCGWindowBounds"] as? [String: Int] else { return nil }
        let owner = info["kCGWindowOwnerName"] as? String
        let wallpaper = layer == CGWindowLevelForKey(.desktopWindow) - 1 && owner == "WindowManager"
        let menu = layer == CGWindowLevelForKey(.mainMenuWindow) && owner == "Window Server"
        guard wallpaper || menu || pid == Int(CommandLine.arguments[2]) else { return nil }
        frame["id"] = id
        frame["layer"] = layer
        return frame
    }
}

app.setActivationPolicy(.regular)
Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
    if !FileManager.default.fileExists(atPath: folder) { app.terminate(nil) }
    if windows.count < titles.count && FileManager.default.fileExists(atPath: folder + "/open\(windows.count)") { openPage() }
    let request = folder + "/layers"
    if FileManager.default.fileExists(atPath: request) {
        do {
            try FileManager.default.removeItem(atPath: request)
            let data: [String: Any] = ["layers": captureLayers(), "pinned": pin.state == .on,
                                       "offset": logView.contentView.bounds.minY]
            try JSONSerialization.data(withJSONObject: data).write(to: URL(fileURLWithPath: request + ".json"), options: .atomic)
        } catch { fatalError(error.localizedDescription) }
    }
}
app.run()
