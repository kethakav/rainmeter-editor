import { describe, expect, it } from "vitest";
import { newBar } from "@/meters/bar";
import { newShape } from "@/meters/shape";
import { newText } from "@/meters/text";
import {
  automaticNumber,
  copyName,
  createSectionNamer,
  displayName,
} from "./layerNames";

const text = newText(0, 0, "", "Arial");
const circle = newShape("circle", { x: 0, y: 0 });

it("tells automatic names from chosen ones", () => {
  expect(automaticNumber("Text12", text)).toBe(12);
  expect(automaticNumber("Circle3", circle)).toBe(3);
  expect(automaticNumber("Room 2024", text)).toBeNull();
  expect(automaticNumber("Text", text)).toBeNull();
  expect(displayName("Text12", text)).toBe("Text 12");
  expect(displayName("MP3 title", text)).toBe("MP3 title");
});

it("names copies", () => {
  expect(copyName("Clock", ["Clock"])).toBe("Clock copy");
  expect(copyName("Clock copy", ["Clock", "Clock copy"])).toBe("Clock copy 2");
});

describe("section names", () => {
  it("keeps automatic names and removes what Rainmeter can't use", () => {
    const next = createSectionNamer();
    expect(next("Text1", text)).toBe("Text1");
    expect(next("My clock [big]", text)).toBe("Myclockbig");
    expect(next("2nd", text)).toBe("Text2nd");
    expect(next("時計", text)).toBe("Text");
    expect(next("Variables", text)).toBe("Variables_2");
    expect(next("MeasureText1", newBar(0, 0))).toBe("LayerMeasureText1");
  });

  it("are unique, whatever their case", () => {
    const next = createSectionNamer();
    expect(
      ["Clock", "clock", "Clock_2", "CLOCK"].map((n) => next(n, text)),
    ).toEqual(["Clock", "clock_2", "Clock_2_2", "CLOCK_3"]);
  });
});
