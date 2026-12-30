# Homebrew formula for Meowffice. It lives in the tap repo (homebrew-meowffice/Formula/meowffice.rb);
# this copy is the source of truth. On each release: set `url` to the tag tarball and `sha256` to its checksum
#   curl -sL <url> | shasum -a 256
# Users:  brew install <account>/meowffice/meowffice  →  meowffice --demo  ·  brew services start meowffice
class Meowffice < Formula
  desc "Pixel cat office for the AI coding agents running in your tmux sessions"
  homepage "https://github.com/homofuturuslab/meowffice"
  url "https://github.com/homofuturuslab/meowffice/archive/refs/tags/v0.4.1.tar.gz"
  sha256 "0a5e4c3420c5210fd00f32d7d9f6ae7fb4af603bca219ee25748d24f01bcb329"
  license "MIT"

  depends_on "python@3.13"
  depends_on "tmux"

  def install
    libexec.install Dir["*.py"], "web", "meoworld", "office.example.json", "AGENT_GUIDE.md"
    py = Formula["python@3.13"].opt_bin/"python3.13"
    (bin/"meowffice").write <<~SH
      #!/bin/bash
      exec "#{py}" "#{libexec}/server.py" "$@"
    SH
    (bin/"meowffice-mcp").write <<~SH
      #!/bin/bash
      exec "#{py}" "#{libexec}/mcp_server.py" "$@"
    SH
  end

  service do
    run [opt_bin/"meowffice"]
    keep_alive true
    process_type :interactive
    environment_variables PATH: std_service_path_env
    log_path var/"log/meowffice.log"
    error_log_path var/"log/meowffice.log"
  end

  def caveats
    <<~EOS
      Open http://127.0.0.1:8765/ after `meowffice` (or `meowffice --demo` to look around without tmux).
      Settings are saved to ~/.config/meowffice/office.json.
      Let an agent decorate the office:  claude mcp add meowffice -- meowffice-mcp
    EOS
  end

  test do
    assert_match "meowffice", shell_output("#{bin}/meowffice --version")
  end
end
