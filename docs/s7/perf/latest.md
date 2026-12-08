# Perf ride, 2026-12-07 14:07 UTC

- Machine: Linux x64 Intel(R) Xeon(R) Processor @ 2.10GHz x2; graphics: ANGLE (Mesa, Vulkan 1.4.335 (llvmpipe (LLVM 20.1.2 256 bits) (0x00000000)), llvmpipe) (software, no real GPU: frame times are NOT what a player sees)
- Ride: 90 s at cycle speed through bazaar, chowk, school, westgali, eastgali, haveli, health, sabzi, canal

## chromium, layout=new
- Play button ready: 26.7 s (budget 4 s: OVER)
- Village ready after Play: n/a (budget 2 s: n/a)
- Downloaded before Play: 9.94 MB (budget 8 MB: OVER); asked for before Play: 37.88 MB; by the end of the ride: 9.9 MB
- Draw calls, worst moment: 0 main (budget 150: ok), 0 shadow, 0 all (budget 250: ok)
- Triangles, worst moment: 0 on screen (budget 450k: ok), 0 incl. shadows
- GPU texture memory: about 1629 MB (budget 400: OVER), plus 31.1 MB screen buffers; 789 textures, 0 meshes' data
- CPU per frame: typical 0.2 ms, 95% under 0.4 ms (budget 12: not judged on software GL), worst 9.9 ms (budget 50: not judged); 0 of 5399 frames over 50 ms
- Time between frames: typical 16.7 ms, 95% under 16.8 ms, worst 33.4 ms
- Game's own worst logic frame 2 ms (zone streaming 0 ms); console errors: 15

