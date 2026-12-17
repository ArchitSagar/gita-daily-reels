import {registerRoot, Composition} from 'remotion';
import {Reel, FPS, totalFrames} from './Reel';
import {Anime, AFPS, animeFrames} from './Anime';
import {Depth, DFPS, depthFrames} from './Depth';

const Root = () => (
  <>
    <Composition id="Reel" component={Reel} fps={FPS} width={1080} height={1920}
      durationInFrames={30} defaultProps={{sections: []}}
      calculateMetadata={({props}) => ({durationInFrames: Math.max(30, totalFrames(props.sections))})} />
    <Composition id="Anime" component={Anime} fps={AFPS} width={1080} height={1920}
      durationInFrames={30} defaultProps={{lines: []}}
      calculateMetadata={({props}) => ({durationInFrames: Math.max(30, animeFrames(props.lines))})} />
    <Composition id="Depth" component={Depth} fps={DFPS} width={1080} height={1920}
      durationInFrames={30} defaultProps={{shots: []}}
      calculateMetadata={({props}) => ({durationInFrames: Math.max(30, depthFrames(props.shots))})} />
  </>
);
registerRoot(Root);
