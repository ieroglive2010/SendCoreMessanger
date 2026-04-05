export const CLOUD_NAME = "dno7pdmgr";
export const UPLOAD_PRESET = "sendcore_upload";

export const uploadToCloudinary = async (uri: string) => {
  const data = new FormData();


  const uriParts = uri.split('.');
  const fileType = uriParts[uriParts.length - 1];
 

  data.append("file", {
    uri,

    type: `image/${fileType === 'jpg' ? 'jpeg' : fileType}`, 
    name: `upload.${fileType}`,
  } as any);

  data.append("upload_preset", UPLOAD_PRESET);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: data,
    }
  );

  const json = await res.json();
  
  if (!json.secure_url) {
    console.error("Cloudinary Error:", json);
    throw new Error("Cloudinary upload failed");
  }

  return json.secure_url;
};