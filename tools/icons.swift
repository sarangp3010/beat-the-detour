// Run with swift tools/icons.swift from the project root on macOS.
import AppKit
import ImageIO

func color(_ hex: Int) -> CGColor {
    CGColor(srgbRed: CGFloat(hex >> 16)/255, green: CGFloat((hex >> 8)&255)/255,
            blue: CGFloat(hex&255)/255, alpha: 1)
}
let teal = color(0x11675F), cream = color(0xFFF9E6), dark = color(0x133F3C), gold = color(0xFFAD59)
for adaptive in [false, true] {
    let alpha: CGImageAlphaInfo = adaptive ? .premultipliedLast : .noneSkipLast
    let c = CGContext(data:nil, width:1024, height:1024, bitsPerComponent:8, bytesPerRow:4096,
                      space:CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo:alpha.rawValue)!
    if adaptive {
        c.translateBy(x:174,y:174)
        c.scaleBy(x:0.66,y:0.66)
    } else {
        c.setFillColor(teal)
        c.fill(CGRect(x:0,y:0,width:1024,height:1024))
    }
    func polygon(_ points: [(Int,Int)], _ fill: CGColor, border: CGFloat) {
        c.addLines(between:points.map {CGPoint(x:$0.0,y:$0.1)})
        c.closePath()
        c.setFillColor(fill)
        c.setStrokeColor(cream)
        c.setLineWidth(border)
        c.drawPath(using:.fillStroke)
    }
    c.setLineJoin(.round)
    c.setLineCap(.round)
    c.setStrokeColor(cream)
    c.setLineWidth(87)
    c.move(to:CGPoint(x:273,y:285))
    c.addArc(tangent1End:CGPoint(x:273,y:505),tangent2End:CGPoint(x:530,y:505),radius:90)
    c.addArc(tangent1End:CGPoint(x:751,y:505),tangent2End:CGPoint(x:751,y:700),radius:90)
    c.addLine(to:CGPoint(x:751,y:700))
    c.strokePath()
    polygon([(273,131),(427,285),(273,439),(119,285)],dark,border:42)
    polygon([(751,893),(587,756),(587,607),(915,607),(915,756)],gold,border:42)
    c.setFillColor(cream)
    c.fill(CGRect(x:710,y:600,width:82,height:116))
    let file = adaptive ? "adaptive-icon" : "icon"
    let url = URL(fileURLWithPath:"assets/"+file+".png")
    let dest = CGImageDestinationCreateWithURL(url as CFURL,"public.png" as CFString,1,nil)!
    CGImageDestinationAddImage(dest,c.makeImage()!,nil)
    precondition(CGImageDestinationFinalize(dest))
}
