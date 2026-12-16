# Deploy (GitHub Pages serves gh-pages branch; pushing main does NOT deploy)

```sh
cd ~/workspace/building-vibes
npx vite build --base=/building-vibes/
git worktree add /tmp/bv-gh-pages gh-pages
rsync -a --delete --checksum --exclude .git dist/ /tmp/bv-gh-pages/  # --checksum: index.html keeps its size across deploys, so rsync's size+mtime quick check can skip it (bit chunk 5)
cd /tmp/bv-gh-pages && git add -A && git commit -m "Deploy <main-sha>" && git push origin gh-pages
cd ~/workspace/building-vibes && git worktree remove /tmp/bv-gh-pages
curl -s https://rahul-05.github.io/building-vibes/ | grep -o 'assets/index-[^"]*\.js'
```

Verify the live bundle contains the newest strings before claiming live.
