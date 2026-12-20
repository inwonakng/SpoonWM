import CoreGraphics
import Darwin

// Posting straight to a PID bypasses WindowServer's hit testing. AppKit also
// needs the destination window and its top-left-relative point. Both are SPI.
@_silgen_name("CGEventSetWindowLocation")
func setWindowLocation(_ event: CGEvent, _ point: CGPoint)
let windowField = CGEventField(rawValue: 51)!

guard CommandLine.arguments.count == 3,
      let pid = pid_t(CommandLine.arguments[1]), pid > 0,
      let window = CGWindowID(CommandLine.arguments[2]), window > 0 else { exit(64) }
guard CGPreflightPostEventAccess() else {
    fputs("Scroll mode needs Accessibility permission to post events.\n", stderr)
    exit(77)
}

while let line = readLine() {
    let fields = line.split(separator: " ")
    guard fields.count == 6,
          let x = Double(fields[0]), let y = Double(fields[1]),
          let localX = Double(fields[2]), let localY = Double(fields[3]),
          let dx = Int16(fields[4]), let dy = Int16(fields[5]),
          let event = CGEvent(scrollWheelEvent2Source: nil, units: .line, wheelCount: 2,
                              wheel1: -Int32(dy), wheel2: -Int32(dx), wheel3: 0) else { exit(65) }
    event.flags = []
    event.location = CGPoint(x: x, y: y)
    event.setIntegerValueField(windowField, value: Int64(window))
    setWindowLocation(event, CGPoint(x: localX, y: localY))
    event.postToPid(pid)
}
