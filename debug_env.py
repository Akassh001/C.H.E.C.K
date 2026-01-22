import sys
import os

print(f"Python Executable: {sys.executable}")
print(f"Current Working Directory: {os.getcwd()}")
print("\nSystem Path:")
for p in sys.path:
    print(f"  - {p}")

print("\nAttempting to import datasets...")
try:
    import datasets
    print(f"SUCCESS! datasets version: {datasets.__version__}")
    print(f"Location: {datasets.__file__}")
except ImportError as e:
    print(f"FAILURE: {e}")

print("\nAttempting to import scikit-learn...")
try:
    import sklearn
    print(f"SUCCESS! scikit-learn version: {sklearn.__version__}")
except ImportError as e:
    print(f"FAILURE: {e}")
