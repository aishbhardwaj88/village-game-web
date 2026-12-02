cd /home/claude/village-game-web
ARMFADE=1 F0=0.62 F1=0.80 AMAX=0.3 BLEND=1 CMIN=0.12 NOUPPER=1 HIPSHIFT=0.08 KURTA_LEG=0.4 KIND=driver node tools/finish-base.mjs tmp/drv_raw.glb tmp/driverbase.glb ${1:-1024} 2>&1 | grep -v "^stretch\|^cut\|prune\|^small"
KNEECMIN=0.03 KNEEBAND=0.06 BLEND=1 CMIN=0.12 NOUPPER=1 HIPSHIFT=0.08 HEM=0.40 KURTA_LEG=0.55 KIND=rider node tools/finish-base.mjs tmp/rdr_raw.glb tmp/riderbase.glb ${1:-1024} 2>&1 | grep -v "^stretch\|^cut\|prune\|^small"
for f in driverbase riderbase; do node tools/fix-head-weights.mjs --write tmp/$f.glb | tail -1; done
for f in riderbase driverbase; do node tools/repaint-torso-skin.mjs tmp/$f.glb tmp/$f.glb | tail -1; done # 2 Dec: skin texels Tripo painted on the shirt sides / back
