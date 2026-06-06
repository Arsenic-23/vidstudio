import { Composition } from "remotion";
import { VideoComposition } from "../components/remotion/Composition";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="VideoComposition"
        component={VideoComposition as any}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          timeline: {
            fps: 30,
            width: 1920,
            height: 1080,
            duration: 30,
            clips: [],
            layers: {
              footage: [],
              text: [],
              captions: [],
              transitions: [],
              animations: [],
              audio: [],
            },
          },
          background: { type: "color", value: "#000000" },
        }}
      />
    </>
  );
};
