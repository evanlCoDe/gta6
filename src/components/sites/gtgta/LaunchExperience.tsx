import { BrandDefs } from "./BrandDefs";
import { Cover } from "./Cover";
import { LoadingHud, LoadingScreen } from "./LoadingScreen";
import {
  BindingDialog,
  FontError,
  FullscreenTools,
  RotateScreen,
} from "./Overlays";

export function LaunchExperience({ tablet }: { tablet: boolean }) {
  return (
    <>
      <BrandDefs />
      <main aria-label="Grand Theft GTA" id="game" data-tablet={tablet ? "" : undefined}>
        <LoadingScreen />
        <div id="frame">
          <video
            draggable="false"
            id="film"
            crossOrigin="anonymous"
            disablePictureInPicture
            disableRemotePlayback
            playsInline
            muted
            preload="metadata"
            aria-label="Launch cinematic"
            hidden
          />
          <div id="stage">
            <Cover />
            <section id="menu" aria-label="Initial setup" hidden />
            <div id="transport" role="status" hidden />
          </div>
        </div>
        <div id="stillwater" aria-hidden="true" />
        <LoadingHud />
        <div
          className="sr-only"
          role="status"
          aria-live="polite"
          id="status"
        />
        <FullscreenTools />
      </main>
      <BindingDialog />
      <RotateScreen />
      <FontError />
    </>
  );
}
