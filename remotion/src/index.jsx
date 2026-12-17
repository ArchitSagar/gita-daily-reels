import {registerRoot, Composition} from 'remotion';
import {Reel, FPS, totalFrames} from './Reel';

// props come from pipeline/render.py (remotion/public/day/props.json)
const Root = () => (
  <Composition id="Reel" component={Reel} fps={FPS} width={1080} height={1920}
    durationInFrames={30} defaultProps={{sections: []}}
    calculateMetadata={({props}) => ({durationInFrames: Math.max(30, totalFrames(props.sections))})} />
);
registerRoot(Root);
