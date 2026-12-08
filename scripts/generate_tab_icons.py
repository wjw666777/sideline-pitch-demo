from pathlib import Path

from PIL import Image, ImageDraw


OUTPUT_DIR = Path(__file__).resolve().parents[1] / "miniprogram" / "assets" / "icons"
SCALE = 4
SIZE = 96
STROKE = 6


def point(x, y):
    return (round(x * SCALE), round(y * SCALE))


def draw_home(draw, color):
    width = STROKE * SCALE
    draw.line(
        [point(12, 45), point(48, 14), point(84, 45)],
        fill=color,
        width=width,
        joint="curve",
    )
    draw.line(
        [point(20, 39), point(20, 82), point(76, 82), point(76, 39)],
        fill=color,
        width=width,
        joint="curve",
    )


def draw_calendar(draw, color):
    width = STROKE * SCALE
    draw.rounded_rectangle(
        [point(12, 20), point(84, 84)],
        radius=9 * SCALE,
        outline=color,
        width=width,
    )
    draw.line([point(14, 36), point(82, 36)], fill=color, width=width)
    draw.line([point(30, 10), point(30, 28)], fill=color, width=width)
    draw.line([point(66, 10), point(66, 28)], fill=color, width=width)
    for x in (29, 48, 67):
        draw.ellipse(
            [point(x - 3, 55), point(x + 3, 61)],
            fill=color,
        )
    for x in (29, 48, 67):
        draw.ellipse(
            [point(x - 3, 69), point(x + 3, 75)],
            fill=color,
        )


def draw_orders(draw, color):
    width = STROKE * SCALE
    draw.rounded_rectangle(
        [point(20, 10), point(76, 86)],
        radius=7 * SCALE,
        outline=color,
        width=width,
    )
    for y in (34, 49, 64):
        draw.line([point(32, y), point(64, y)], fill=color, width=width)


def draw_profile(draw, color):
    width = STROKE * SCALE
    draw.ellipse(
        [point(33, 12), point(63, 42)],
        outline=color,
        width=width,
    )
    draw.arc(
        [point(16, 50), point(80, 104)],
        start=180,
        end=360,
        fill=color,
        width=width,
    )


ICONS = {
    "home": draw_home,
    "calendar": draw_calendar,
    "orders": draw_orders,
    "profile": draw_profile,
}


def render(name, painter, color, suffix):
    size = SIZE * SCALE
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    painter(draw, color)
    image = image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
    image.save(OUTPUT_DIR / f"tab-{name}{suffix}.png", optimize=True)


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, painter in ICONS.items():
        render(name, painter, "#8A918B", "")
        render(name, painter, "#10261D", "-active")


if __name__ == "__main__":
    main()
