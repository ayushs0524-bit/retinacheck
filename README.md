# RetinaCheck (static site for Vercel)
Deploy: run `npx vercel` in this folder, or push it to GitHub and import it at vercel.com/new.
Framework preset: Other. No build command.

Enable real grading:
1. Get the APTOS 2019 Blindness Detection data from Kaggle.
2. pip install -r training/requirements.txt
3. python training/train.py --data path/to/aptos   (use a GPU: Kaggle or Colab)
4. This writes model.onnx next to index.html. Redeploy.

Without model.onnx the site runs the photo quality check and a labelled sample walkthrough.
Screening aid prototype, not a medical device.
