// Languages the solver supports. Client-safe (no secrets). Programs read stdin and print to stdout.

export const LANGUAGES = {
  python: {
    label: "Python 3",
    judge0Id: 71,
    monaco: "python",
    starter: `import sys

def main():
    data = sys.stdin.read().split()
    # parse input, print the answer

main()
`,
  },
  cpp: {
    label: "C++",
    judge0Id: 54,
    monaco: "cpp",
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    // read from cin, print to cout
    return 0;
}
`,
  },
  java: {
    label: "Java",
    judge0Id: 62,
    monaco: "java",
    starter: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        // read input, print the answer
    }
}
`,
  },
  javascript: {
    label: "JavaScript (Node)",
    judge0Id: 63,
    monaco: "javascript",
    starter: `const input = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/);
// parse input, console.log the answer
`,
  },
} as const;

export type Language = keyof typeof LANGUAGES;

export function isLanguage(l: string): l is Language {
  return Object.hasOwn(LANGUAGES, l);
}
