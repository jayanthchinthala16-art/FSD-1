import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const PORT = process.env.PORT || 5000;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const FILE = path.join(DATA_DIR, "products.json");

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Methods",
    "GET,POST,PUT,DELETE,OPTIONS"
  );
  res.header("Access-Control-Allow-Headers", "Content-Type,Authorization");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Make sure the data folder and JSON file exist.
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(FILE)) {
  fs.writeFileSync(FILE, "[]", "utf-8");
}

function readProducts() {
  const contents = fs.readFileSync(FILE, "utf-8");
  const products = JSON.parse(contents);

  if (!Array.isArray(products)) {
    throw new Error("products.json must contain a JSON array");
  }

  return products;
}

function writeProducts(products) {
  fs.writeFileSync(FILE, JSON.stringify(products, null, 2), "utf-8");
}

function handleError(res, error) {
  console.error(error);
  return res.status(500).json({
    message: "A server or data file error occurred",
  });
}

app.get("/", (req, res) => {
  res.send("Products server running");
});

// Register the same CRUD routes under both URL prefixes.
for (const basePath of ["/products", "/api/v1/products"]) {
  // CREATE: add a product
  app.post(basePath, (req, res) => {
    try {
      const products = readProducts();
      const highestId = products.reduce(
        (maxId, product) => Math.max(maxId, Number(product.id) || 0),
        0
      );

      const newProduct = {
        ...req.body,
        id: highestId + 1,
      };

      products.push(newProduct);
      writeProducts(products);

      return res.status(201).json({
        message: "Product added successfully",
        data: newProduct,
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  // READ: get all products; optional category filter
  app.get(basePath, (req, res) => {
    try {
      let products = readProducts();
      const category = req.query.category;

      if (category) {
        products = products.filter(
          (product) => product.category === category
        );
      }

      return res.status(200).json({
        message: "Products fetched successfully",
        data: products,
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  // READ: get one product by ID
  app.get(`${basePath}/:id`, (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({ message: "Product ID must be a number" });
      }

      const products = readProducts();
      const product = products.find((item) => Number(item.id) === id);

      if (!product) {
        return res.status(404).json({ message: "Product not found" });
      }

      return res.status(200).json({
        message: "Product details fetched successfully",
        data: product,
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  // UPDATE: update a product by ID
  app.put(`${basePath}/:id`, (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({ message: "Product ID must be a number" });
      }

      const products = readProducts();
      const index = products.findIndex((item) => Number(item.id) === id);

      if (index === -1) {
        return res.status(404).json({ message: "Product not found" });
      }

      // Keep the existing ID even if the request body includes a different one.
      products[index] = {
        ...products[index],
        ...req.body,
        id: products[index].id,
      };

      writeProducts(products);

      return res.status(200).json({
        message: "Product updated successfully",
        data: products[index],
      });
    } catch (error) {
      return handleError(res, error);
    }
  });

  // DELETE: delete a product by ID
  app.delete(`${basePath}/:id`, (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({ message: "Product ID must be a number" });
      }

      const products = readProducts();
      const index = products.findIndex((item) => Number(item.id) === id);

      if (index === -1) {
        return res.status(404).json({ message: "Product not found" });
      }

      const [deletedProduct] = products.splice(index, 1);
      writeProducts(products);

      return res.status(200).json({
        message: "Product deleted successfully",
        data: deletedProduct,
      });
    } catch (error) {
      return handleError(res, error);
    }
  });
}

// Return JSON for any route that does not exist.
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.listen(PORT, () => {
  console.log(`Products server listening on port ${PORT}`);
});
