import os

root_dir = r"d:\ccp-phase-1"
output_file = r"d:\ccp-phase-1\Project_Copy_Prompt.md"

ignore_dirs = {
    ".git", ".venv", "node_modules", "data", "datasets", "__pycache__", 
    ".vscode", "models", "onnx_models", "dist", "build", ".next", ".turbo",
    ".cache", "coverage", ".docusaurus", "public", ".angular", ".husky"
}

ignore_exts = {
    ".pyc", ".ico", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".lock", 
    ".onnx", ".npz", ".h5", ".csv", ".log", ".pt", ".bin", ".ipynb", 
    ".mp3", ".mp4", ".wav", ".pdf", ".zip", ".tar", ".gz", ".sqlite",
    ".db", ".sqlite3", ".pkl"
}

ignore_files = {
    "package-lock.json", "yarn.lock", "poetry.lock", "pnpm-lock.yaml",
    "check_workers.log", "Project_Copy_Prompt.md", "generate_prompt.py",
    "README.md"  # Often too long and redundant if you have all source files
}

MAX_FILE_SIZE = 100 * 1024  # 100 KB limit for reading files

def ext_to_lang(filename):
    if filename.endswith(".js"): return "javascript"
    if filename.endswith(".jsx"): return "jsx"
    if filename.endswith(".ts"): return "typescript"
    if filename.endswith(".tsx"): return "tsx"
    if filename.endswith(".py"): return "python"
    if filename.endswith(".json"): return "json"
    if filename.endswith(".html"): return "html"
    if filename.endswith(".css"): return "css"
    if filename.endswith(".md"): return "markdown"
    if filename.endswith(".yml") or filename.endswith(".yaml"): return "yaml"
    return ""

try:
    with open(output_file, "w", encoding="utf-8") as out:
        out.write("# Project Context Prompt\n\n")
        out.write("This document contains the file structure and key file contents of the C.H.E.C.K project. ")
        out.write("Use this as a master context to understand the application architecture and implementation details.\n\n")
        
        # Write directory tree
        out.write("## Project Structure\n```text\n")
        for dirpath, dirnames, filenames in os.walk(root_dir):
            dirnames[:] = [d for d in dirnames if d not in ignore_dirs]
            level = dirpath.replace(root_dir, '').count(os.sep)
            indent = ' ' * 4 * level
            out.write(f"{indent}{os.path.basename(dirpath)}/\n")
            subindent = ' ' * 4 * (level + 1)
            for f in filenames:
                if any(f.endswith(ext) for ext in ignore_exts) or f in ignore_files:
                    continue
                out.write(f"{subindent}{f}\n")
        out.write("```\n\n")
        
        out.write("## File Contents\n\n")
        # Write file contents
        for dirpath, dirnames, filenames in os.walk(root_dir):
            dirnames[:] = [d for d in dirnames if d not in ignore_dirs]
            for f in filenames:
                if any(f.endswith(ext) for ext in ignore_exts) or f in ignore_files:
                    continue
                
                filepath = os.path.join(dirpath, f)
                relpath = os.path.relpath(filepath, root_dir)
                
                if os.path.getsize(filepath) > MAX_FILE_SIZE:
                    out.write(f"### File: `{relpath}`\n\n")
                    out.write(f"*(File omitted due to size constraint: > {MAX_FILE_SIZE/1024:.0f}KB)*\n\n")
                    continue
                
                out.write(f"### File: `{relpath}`\n\n")
                lang = ext_to_lang(f)
                out.write(f"```{lang}\n")
                
                content = ""
                try:
                    with open(filepath, "r", encoding="utf-8") as infile:
                        content = infile.read()
                        out.write(content)
                except UnicodeDecodeError:
                    out.write("// File is binary or not valid UTF-8, content omitted.\n")
                except Exception as e:
                    out.write(f"// Error reading file: {str(e)}\n")
                    
                if content and not content.endswith("\n"):
                    out.write("\n")
                out.write("```\n\n")
                
    print(f"Success! Generated {output_file}")
except Exception as e:
    print(f"Failed to generate file: {e}")
