// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "TrainingCourtKit",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "TrainingCourtKit", targets: ["TrainingCourtKit"]),
    ],
    targets: [
        .target(name: "TrainingCourtKit"),
        .testTarget(
            name: "TrainingCourtKitTests",
            dependencies: ["TrainingCourtKit"],
            resources: [.copy("Fixtures")]
        ),
    ]
)
