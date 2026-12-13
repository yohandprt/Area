import json
import os
import sys

# Seuil CVSS : HIGH (7.0) et CRITICAL bloquent
THRESHOLD = 7.0


# Bloque si une faille dépasse le seuil
def main(report_path):
    with open(report_path) as report_file:
        report = json.load(report_file)

    blocking = 0
    for result in report.get("results", []):
        source = os.path.relpath(result["source"]["path"])
        for package in result.get("packages", []):
            name = f'{package["package"]["name"]} {package["package"]["version"]}'
            for group in package.get("groups", []):
                severity = group.get("max_severity")
                score = float(severity) if severity else None
                blocks = score is None or score >= THRESHOLD
                blocking += blocks
                label = "BLOQUANT" if blocks else "signalé"
                print(f'{label:9} {severity or "inconnue":9} {group["ids"][0]:22} {name}  ({source})')

    if blocking:
        print(f"\n{blocking} faille(s) au-dessus du seuil {THRESHOLD} : à corriger ou à accepter dans osv-scanner.toml.")
        sys.exit(1)
    print(f"\nAucune faille au-dessus du seuil {THRESHOLD}.")


if __name__ == "__main__":
    main(sys.argv[1])
