import React from "react";
import { Composition } from "remotion";
import { RomanShort, ROMAN_FRAMES } from "./videos/roman/Roman";

export const Root: React.FC = () => (
  <Composition id="RomanShort" component={RomanShort} durationInFrames={ROMAN_FRAMES} fps={30} width={1080} height={1920} />
);
