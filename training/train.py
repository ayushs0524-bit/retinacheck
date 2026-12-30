"""Usage: python train.py --data path/to/aptos   (folder with train.csv and train_images/)"""
import argparse, os
import pandas as pd
import torch
from PIL import Image
from sklearn.metrics import cohen_kappa_score, recall_score
from sklearn.model_selection import train_test_split
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms
from core import TF, build_model

class Retina(Dataset):
    def __init__(self, df, root, train):
        self.df, self.root = df.reset_index(drop=True), root
        aug = [transforms.RandomHorizontalFlip(), transforms.RandomRotation(20)] if train else []
        self.tf = transforms.Compose(aug + [TF])
    def __len__(self):
        return len(self.df)
    def __getitem__(self, i):
        r = self.df.iloc[i]
        p = os.path.join(self.root, "train_images", r.id_code + ".png")
        return self.tf(Image.open(p).convert("RGB")), int(r.diagnosis)

def export(model, dev):
    """Saves the model where the web app looks for it."""
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "model.onnx")
    torch.onnx.export(model.eval(), torch.zeros(1, 3, 224, 224, device=dev), out,
                      input_names=["input"], output_names=["logits"], dynamo=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--epochs", type=int, default=8)
    a = ap.parse_args()
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    df = pd.read_csv(os.path.join(a.data, "train.csv"))
    tr, va = train_test_split(df, test_size=0.2, stratify=df.diagnosis, random_state=42)
    tl = DataLoader(Retina(tr, a.data, True), batch_size=32, shuffle=True, num_workers=2)
    vl = DataLoader(Retina(va, a.data, False), batch_size=32, num_workers=2)
    model = build_model(pretrained=True).to(dev)
    counts = tr.diagnosis.value_counts().sort_index()
    weights = torch.tensor((len(tr) / (5 * counts)).values, dtype=torch.float32, device=dev)
    loss_fn = torch.nn.CrossEntropyLoss(weight=weights)
    opt = torch.optim.AdamW(model.parameters(), lr=3e-4)
    best = -1
    for epoch in range(a.epochs):
        model.train()
        for x, y in tl:
            opt.zero_grad()
            loss_fn(model(x.to(dev)), y.to(dev)).backward()
            opt.step()
        model.eval()
        pred, true = [], []
        with torch.no_grad():
            for x, y in vl:
                pred += model(x.to(dev)).argmax(1).cpu().tolist()
                true += y.tolist()
        qwk = cohen_kappa_score(true, pred, weights="quadratic")
        sens = recall_score([t >= 2 for t in true], [p >= 2 for p in pred])
        print(f"epoch {epoch+1}: QWK {qwk:.3f}, referable sensitivity {sens:.3f}")
        if qwk > best:
            best = qwk
            export(model, dev)

if __name__ == "__main__":
    main()
