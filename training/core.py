import torch
from torchvision import models, transforms

GRADES = ["No DR", "Mild", "Moderate", "Severe", "Proliferative DR"]
TF = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

def build_model(pretrained=False):
    w = models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
    m = models.efficientnet_b0(weights=w)
    m.classifier[1] = torch.nn.Linear(m.classifier[1].in_features, len(GRADES))
    return m
