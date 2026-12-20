import React from "react";
import { Composition } from "remotion";
import { SpaceShort, SPACE_FRAMES } from "./videos/space/Space";

export const Root: React.FC = () => (
  <Composition id="SpaceShort" component={SpaceShort} durationInFrames={SPACE_FRAMES} fps={30} width={1080} height={1920} />
);
